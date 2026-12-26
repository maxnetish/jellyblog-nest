# Деплой jellyblog на VPS

Инструкция по выкату. Все домены в примерах — `example.com`: реальный адрес сервера хранится локально в `.env.deploy`, домен — в `.env.deploy` и в серверном `/srv/jellyblog/.env`.

## 1. Как устроено

```
интернет → nginx на хосте (TLS, certbot, HTTP/2)
             ├── /            → 127.0.0.1:4000  Angular SSR (HTML)
             ├── /api/…       → 127.0.0.1:3000  NestJS
             ├── /swagger     → 127.0.0.1:3000  Swagger UI (открыт)
             ├── /swagger-json→ 127.0.0.1:3000  OpenAPI
             └── *.js|.css|.svg|.ico|.woff2 …
                              → файлы с диска (gzip_static/brotli_static), SSR не участвует
                                   │
                                   └── postgres:5432 (docker-сеть, наружу не публикуется)
```

- **Сборка локальная**: `nx build` → на сервер уезжает `dist/` + файлы деплоя. Образы Docker собираются на самом VPS (без registry и без cross-arch).
- **Статика — с диска**: `frontend:build` после сборки кладёт рядом с бандлами `.gz` и `.br` (`scripts/compress.mjs`), nginx берёт их из `$APP_DIR/dist/apps/frontend/browser` — того каталога, куда rsync'ится `dist/`. Монтировать ничего не нужно: nginx на хосте и файлы уже там.
- **nginx — на хосте**, не в compose: TLS и продление сертификата уже настроены certbot'ом. Снаружи — HTTP/2 (`http2 on;`), до приложений — обычный HTTP/1.1 по `127.0.0.1`.
- **Node — PID 1** в контейнере, без PM2; рестарты через `restart: unless-stopped`.
- **Миграции — отдельный шаг деплоя**, не при старте (см. `docs/decision/MIGRATION.md`).
- **Логи** — JSON в stdout, драйвер `json-file` с лимитами (§7).

## 2. Что должно быть

Локально:

- Node 22 и зависимости (`npm ci`);
- ssh-доступ по ключу к пользователю `deploy` на сервере; ключ с паролем, поэтому один раз за сессию:

  ```bash
  ssh-add <путь-к-ключу>
  ```

- `.env.deploy` в корне репозитория (в `.gitignore`):

  ```bash
  cp .env.deploy.example .env.deploy   # затем вписать сервер и домен
  ```

  | Переменная | Обязательна | По умолчанию |
  |---|---|---|
  | `DEPLOY_HOST` | да | — |
  | `PUBLIC_HOST` | нет | хост из `DEPLOY_HOST` (часть после `@`) |
  | `APP_DIR` | нет | `/srv/jellyblog` |

На сервере (проверено на текущем stage):

| Параметр | Значение |
|---|---|
| ОС | Ubuntu 26.04 LTS, x86_64 |
| Docker | 29.1.3 + Compose 2.40.3, пользователь `deploy` в группе `docker` |
| nginx | 1.28.3, конфиг certbot'а в `/etc/nginx/sites-available/` |
| Сертификат | `/etc/letsencrypt/live/$PUBLIC_HOST/` |
| Порты | 80/443 — nginx; 3000/4000 — только `127.0.0.1` |
| ufw | active, 22/80/443 |
| sudo | у `deploy` нет → `apt` и установку конфига nginx делает root (вручную, один раз) |
| Каталог | `/srv/jellyblog`, `.env` — `deploy:deploy 600` |

## 3. Первичная настройка (один раз)

### 3.1 Серверный `.env`

Шаблон — `deploy/.env.prod.example`:

```bash
scp deploy/.env.prod.example "$DEPLOY_HOST:/tmp/env.prod.example"
ssh "$DEPLOY_HOST"        # дальше — на сервере
sudo install -o deploy -g deploy -m 600 /tmp/env.prod.example /srv/jellyblog/.env
# затем заполнить секреты и PUBLIC_HOST
```

| Переменная | Значение | Зачем |
|---|---|---|
| `POSTGRES_*` | user/password/db | postgres и backend в docker-сети (порт внутри всегда 5432) |
| `JWT_SECRET`, `S3_ENCRYPTION_KEY` | секреты | auth и шифрование S3-кредов |
| `ADMIN_LOGIN`, `ADMIN_PASSWORD` | заполнены | админ создаётся при первом старте, если админов нет |
| `PUBLIC_HOST` | ваш домен | `NG_ALLOWED_HOSTS` для SSR |
| `SECURE_COOKIES` | `true` | cookies только по HTTPS |
| `TRUST_PROXY` | `1` | `req.ip` из `X-Forwarded-For` |
| `LOG_LEVEL`, `LOG_PRETTY`, `LOG_HTTP_QUIET` | `info`, `false`, `/api/health` | JSON-логи в stdout |

`PUBLIC_HOST` в серверном `.env` и в `.env.deploy` должны совпадать.

### 3.2 nginx

Статику отдаёт `gzip_static` (встроен в пакет nginx) и `brotli_static` (отдельный модуль из репозитория Ubuntu). Выкат (§4) кладёт отрендеренный конфиг в `/srv/jellyblog/deploy/nginx.site.conf`, а привилегированные шаги один раз делает root (у `deploy` sudo нет):

```bash
ssh root@<сервер>        # дальше — на сервере
apt install -y libnginx-mod-http-brotli-static

set -a; . /srv/jellyblog/.env; set +a      # только ради $PUBLIC_HOST для имени файла
cp /srv/jellyblog/deploy/nginx.site.conf "/etc/nginx/sites-available/$PUBLIC_HOST.conf"
nginx -t && systemctl reload nginx
```

В шаблоне уже стоит `http2 on;` (директива nginx ≥ 1.25.1; старый синтаксис `listen 443 ssl http2` в 1.25.2+ даёт warning). Ничего дополнительно ставить не нужно: модуль `--with-http_v2_module` в пакете Ubuntu есть, ALPN и TLS 1.2/1.3 идут из certbot-настроек.

Повторять `cp` + `nginx -t` нужно при каждом изменении шаблона. Без пакета `brotli_static` `nginx -t` упадёт на `unknown directive` — старый конфиг продолжит работать, но новый не применится; тогда достаточно убрать из статик-блока `brotli_static on;`.

Конфиг сохраняет certbot-строки (`ssl_certificate`, `options-ssl-nginx.conf`, `ssl_dhparam`) и блок `:80 → 301`, поэтому продление сертификата продолжает работать. Проверка: `certbot renew --dry-run`.

Домен и каталог подставляются в шаблон `deploy/nginx.site.conf.template` при выкате (`${PUBLIC_HOST}`, `${APP_DIR}`), в репозитории их нет. Если меняли `APP_DIR`, конфиг надо переустановить — путь к статике в нём уже другой.

### 3.3 Бэкапы БД

`/srv/jellyblog/backup.sh`:

```bash
#!/usr/bin/env bash
set -euo pipefail
cd /srv/jellyblog
set -a; . ./.env; set +a
docker compose exec -T postgres pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB" \
  | gzip > "backups/$(date +%F).sql.gz"
find backups -name '*.sql.gz' -mtime +14 -delete
```

```bash
# /etc/cron.d/jellyblog-backup
0 3 * * * deploy /srv/jellyblog/backup.sh
```

## 4. Выкат

```bash
./scripts/deploy.sh
```

Скрипт:

1. `nx run-many -t build -p backend frontend`; тег образа — короткий git SHA.
2. rsync `dist/`, Dockerfile'ы, compose, `.dockerignore` → `/srv/jellyblog`.
3. Рендерит `deploy/nginx.site.conf` из шаблона (подставляет `PUBLIC_HOST` и `APP_DIR`) и кладёт рядом с compose.
4. На сервере: `docker compose build` → `up -d postgres` → `run --rm -T backend node migrate.js` → `up -d --wait backend frontend` → `image prune`.
5. Проверяет `https://$PUBLIC_HOST/` и `/api/health`, печатает команду установки nginx-конфига.

Миграции идут **до** пересоздания контейнеров: если миграция упала, `set -e` остановит деплой, а старые контейнеры продолжат работать. Даунтайм при обычном выкате — 1–3 секунды (пересоздание контейнера).

Пересоздание контейнеров удаляет их предыдущие логи — если они нужны для разбора, сохраните их заранее (§7).

## 5. Проверка после выката

```bash
curl -I "https://$PUBLIC_HOST/"              # 200 (или 302 → /posts)
curl -s "https://$PUBLIC_HOST/api/health"    # {"status":"ok", "info":{"database":…}}
curl -I "https://$PUBLIC_HOST/swagger"       # 200
ssh "$DEPLOY_HOST" 'cd /srv/jellyblog && docker compose ps'   # все healthy
```

Предварительно сжатая статика:

```bash
JS=$(curl -s "https://$PUBLIC_HOST/" | grep -o 'main-[A-Z0-9]*\.js' | head -1)
curl -sI -H 'Accept-Encoding: br'   "https://$PUBLIC_HOST/$JS" | grep -iE 'content-encoding|cache-control'
curl -sI -H 'Accept-Encoding: gzip' "https://$PUBLIC_HOST/$JS" | grep -iE 'content-encoding|cache-control'
# br: content-encoding: br, gzip: content-encoding: gzip, оба — cache-control: max-age=31536000
# без Accept-Encoding — заголовка нет, приходит исходный файл
```

На этой сборке (nginx 1.28.3, модуль из Ubuntu) `brotli_static` выигрывает у `gzip_static`: при `Accept-Encoding: gzip, deflate, br` приходит `br`. Если на другой сборке приходит `gzip` — динамический модуль подключился позже встроенного, и в статик-блоке ставится `gzip_static off;`.

HTTP/2:

```bash
curl -sI --http2   "https://$PUBLIC_HOST/posts" | head -1   # HTTP/2 200
curl -sI --http1.1 "https://$PUBLIC_HOST/posts" | head -1   # HTTP/1.1 200 (не у всех клиентов h2)
echo | openssl s_client -connect "$PUBLIC_HOST:443" -alpn h2 2>/dev/null | grep -i 'ALPN protocol'   # h2
```

`curl` с поддержкой nghttp2 выбирает h2 сам, поэтому `--http2` нужен скорее для наглядности; `--http1.1` — чтобы проверить, что старый протокол тоже обслуживается.

В браузере: `/posts` (HTML приходит с сервера, а не пустой каркас), вход в админку, создание/публикация поста.

## 6. Откат

Образы тегируются коротким SHA и остаются на сервере (prune удаляет старше 7 дней):

```bash
ssh "$DEPLOY_HOST"
cd /srv/jellyblog
docker images | grep jellyblog
IMAGE_TAG=<предыдущий_sha> docker compose up -d backend frontend
```

Откат кода не откатывает миграцию БД: миграции пишем только additive (`docs/decision/MIGRATION.md`), иначе — восстановление из дампа.

## 7. Логи

Приложение пишет JSON в stdout (`docs/decision/LOGGING.md`), Docker складывает их драйвером `json-file` в
`/var/lib/docker/containers/<id>/<id>-json.log` (файлы принадлежат `root` — читать только через Docker).

| Контейнер | Лимит | Ротация |
|---|---|---|
| `backend` | 10 МБ | 5 файлов (`-json.log`, `-json.log.1` … `.4`) |
| `frontend` | 10 МБ | 5 файлов |
| `postgres` | 10 МБ | 3 файла |

Итого не больше ~130 МБ на все контейнеры.

```bash
cd /srv/jellyblog

# живой хвост
docker compose logs -f backend

# только warn и выше (уровни pino: 20 debug, 30 info, 40 warn, 50 error)
docker compose logs --since 1h backend | jq 'select(.level >= 40)'

# один запрос — по id из nginx access.log
docker compose logs --since 1h backend | jq 'select(.req.id == "<id из access.log>")'

# по маршруту
docker compose logs --since 1h backend | jq 'select(.req.path == "/api/posts")'
```

nginx логирует в `/var/log/nginx/access.log` и `error.log` (права `www-data:adm 640`, читать через `sudo`),
ротация штатная: `/etc/logrotate.d/nginx` — daily, 14 копий, сжатие.

```bash
# id запроса из nginx → потом искать в логах бэкенда (X-Request-Id = req.id)
sudo tail -n 20 /var/log/nginx/access.log
```

**Логи контейнера исчезают при его пересоздании** (а `deploy.sh` пересоздаёт контейнеры). Если нужен разбор
«до деплоя» — сохранить заранее:

```bash
docker compose logs --no-log-prefix backend > "/tmp/backend-$(date +%F-%H%M).log"
```

## 8. Если что-то не так

| Симптом | Причина | Что делать |
|---|---|---|
| `400 Header "host" … is not allowed` | `NG_ALLOWED_HOSTS` пуст или не совпадает с доменом | проверить `PUBLIC_HOST` в `/srv/jellyblog/.env`, перезапустить `frontend` |
| Страницы рендерятся с «Error loading posts» | SSR не достучался до API | `INTERNAL_API_URL` в compose (`http://backend:3000`), `docker compose logs backend` |
| `502` от nginx | контейнеры не поднялись | `docker compose ps`, `docker compose logs backend frontend` |
| `504`, но контейнеры healthy | бэкенд не отвечает на `/api/health` из-за БД | `docker compose logs postgres`, проверить `POSTGRES_*` |
| Деплой падает на `ssh`: `Permission denied` | ключ не в ssh-agent | `ssh-add <путь-к-ключу>` |
| Миграция упала | несовместимая схема/данные | старые контейнеры продолжают работать; чинить миграцию, при необходимости restore из `backups/` |
| Домен отвечает, но контент старый | nginx смотрит не туда / кэш браузера | `sudo nginx -T \| grep -E 'proxy_pass\|root'`; проверить `curl -I` |
| Статика приходит без `Content-Encoding` | клиент не прислал `Accept-Encoding` / `.gz`/`.br` не собраны / nginx смотрит не в тот каталог | `ls $APP_DIR/dist/apps/frontend/browser/*.br`, `sudo nginx -T \| grep root` |
| `404` на `chunk-*.js` после выката | `root` в конфиге не совпадает с `APP_DIR` либо старый конфиг без `@ssr` | переустановить конфиг (§3.2), `sudo nginx -T \| grep -A3 location` |
| `nginx -t`: `unknown directive "brotli_static"` | не установлен `libnginx-mod-http-brotli-static` | `apt install -y libnginx-mod-http-brotli-static` (§3.2) |
| `curl --http2` отдаёт `HTTP/1.1` | конфиг не установлен / nginx старше 1.25.1 / клиент без ALPN | `nginx -T \| grep http2`; для старых сборок — `listen 443 ssl http2;` вместо `http2 on;` |

Полезное:

```bash
# что реально в контейнере
docker compose exec frontend node -e "console.log(process.env.NG_ALLOWED_HOSTS)"
# версия образа, которая работает
docker compose ps --format '{{.Name}} {{.Image}} {{.Status}}'
```

## 9. Справочник

### Раскладка на сервере

```
/srv/jellyblog/
  docker-compose.yml     ← из deploy/docker-compose.prod.yml
  .env                   ← окружение прода (600), compose читает его сам
  .dockerignore
  deploy/Dockerfile.backend
  deploy/Dockerfile.frontend
  deploy/nginx.site.conf ← отрендеренный конфиг (домен подставлен)
  dist/apps/backend/     main.js, migrate.js, package.json (+map)
  dist/apps/frontend/    browser/ (root nginx: файлы + .gz/.br) + server/
  backups/               дампы БД
```

Build context — `/srv/jellyblog`, Dockerfile'ы в `deploy/`, поэтому пути `dist/apps/...` одинаковы локально и на сервере. Статику nginx читает прямо из `$APP_DIR/dist/apps/frontend/browser` (файлы `deploy:deploy 755/644` — `www-data` хватает), поэтому bind-mount в compose не нужен.

### Файлы в репозитории

```
deploy/Dockerfile.backend        node:22-alpine + npm install --omit=dev (по package.json от webpack-плагина)
deploy/Dockerfile.frontend       node:22-alpine + dist/apps/frontend (node_modules не нужны)
deploy/docker-compose.prod.yml   исходник compose (на сервере — docker-compose.yml в корне APP_DIR)
deploy/nginx.site.conf.template  конфиг nginx с ${PUBLIC_HOST} и ${APP_DIR}, подставляются при выкате
deploy/.env.prod.example         шаблон серверного .env
.env.deploy.example              шаблон локальных настроек выката
scripts/deploy.sh                выкат
.dockerignore                    не тащить .env, backups, node_modules в build context
```

Реальных доменов, IP и имён ключей в репозитории нет.

### Почему так (грабли, на которые уже наступили)

- `nx run backend:prune` для деплоя **не подходит**: берёт `apps/backend/package.json` (6 пакетов) и затирает сгенерированный build'ом список зависимостей — в образе не хватает `dotenv` и др. Поэтому Dockerfile использует `dist/apps/backend/package.json` и `npm install --omit=dev` (lock воркспейса для `npm ci` не годится: dev-пакеты и несовпадение `ts-node` для peer `typeorm`).
- `security.allowedHosts: []` в `apps/frontend/project.json` — не баг: рабочий список приходит из `NG_ALLOWED_HOSTS` в рантайме, менять `project.json` не нужно.
- `docker compose run` без `-T` и `</dev/null` съедает stdin — в heredoc `deploy.sh` это обрывало скрипт на середине.
- Порты публикуются только на `127.0.0.1`: Docker обходит ufw, поэтому наружу должен смотреть только nginx. Postgres не публикуется вовсе.
- `/etc/nginx/proxy_params.conf` на этом сервере нет — заголовки прописаны инлайном (в `location /` и `location @ssr`).
- Статика в nginx отбирается по расширению, а не `try_files $uri @ssr` в `location /`: на `/` такой `try_files` натыкается на каталог и отдаёт `403 directory index of …` (в `browser/` есть только `index.csr.html`).
- `try_files` для статики падает в `@ssr`, а не в `404`: rsync с `--delete` обновляет `browser/` раньше, чем пересоздаются контейнеры, и в этом окне старый контейнер ещё рендерит HTML со старыми хешами — он же их и отдаёт.
- `gzip_static` — встроенный модуль, `brotli_static` — динамический (`libnginx-mod-http-brotli-static`); если gzip перехватывает запрос, в статик-блоке ставится `gzip_static off;`.
- `pg_isready` сразу после создания контейнера может ответить до готовности схемы; в compose это закрыто healthcheck'ом, в ручных прогонах нужен `sleep`.

### Второй домен (прод)

- Отдельный каталог `/srv/jellyblog-prod`, свой compose-проект (порты 3000/4000 заняты → 3100/4100) и свой `.env` с `PUBLIC_HOST`.
- Второй `server`-блок в nginx с сертификатом на новый домен.
- `NG_ALLOWED_HOSTS` принимает список через запятую, так что оба домена можно повесить и на один контейнер.
