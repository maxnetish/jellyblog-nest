#!/usr/bin/env bash
# Выкат jellyblog на сервер. Запускается локально из корня репозитория:
#   ./scripts/deploy.sh
#
# Настройки (переменные окружения или файл .env.deploy, он в .gitignore):
#   DEPLOY_HOST  обязательна, например deploy@example.com
#   PUBLIC_HOST  домен для HTTPS-проверки и nginx; по умолчанию — хост из DEPLOY_HOST
#   APP_DIR      каталог на сервере, по умолчанию /srv/jellyblog
# Шаблон: cp .env.deploy.example .env.deploy
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -f .env.deploy ]; then
  # shellcheck disable=SC1091
  . ./.env.deploy
fi

: "${DEPLOY_HOST:?Задайте DEPLOY_HOST (например deploy@example.com) — в окружении или в .env.deploy}"
APP_DIR=${APP_DIR:-/srv/jellyblog}
PUBLIC_HOST=${PUBLIC_HOST:-${DEPLOY_HOST#*@}}
TAG=$(git rev-parse --short HEAD)

if ! ssh -o BatchMode=yes -o ConnectTimeout=10 "$DEPLOY_HOST" true 2>/dev/null; then
  echo "Нет доступа к $DEPLOY_HOST по ключу." >&2
  echo "Загрузите ключ в ssh-agent (ssh-add <путь-к-ключу>) и повторите" >&2
  exit 1
fi

echo "==> build $TAG"
npx nx run-many -t build -p backend frontend

echo "==> upload"
rsync -az --delete dist/ "$DEPLOY_HOST:$APP_DIR/dist/"
rsync -az deploy/Dockerfile.backend deploy/Dockerfile.frontend "$DEPLOY_HOST:$APP_DIR/deploy/"
rsync -az docker-compose.prod.yml "$DEPLOY_HOST:$APP_DIR/docker-compose.yml"
rsync -az .dockerignore "$DEPLOY_HOST:$APP_DIR/.dockerignore"

# Домен и каталог живут в .env / .env.deploy, а не в репозитории: подставляем их в шаблон nginx
sed -e "s|\${PUBLIC_HOST}|$PUBLIC_HOST|g" -e "s|\${APP_DIR}|$APP_DIR|g" deploy/nginx.site.conf.template > deploy/nginx.site.conf
rsync -az deploy/nginx.site.conf "$DEPLOY_HOST:$APP_DIR/deploy/nginx.site.conf"

echo "==> deploy"
ssh "$DEPLOY_HOST" "cd $APP_DIR && IMAGE_TAG=$TAG bash -s" <<'REMOTE'
set -euo pipefail
docker compose build
docker compose up -d postgres
# Миграции — до пересоздания контейнеров: если упадут, старые продолжат работать.
# -T и </dev/null: иначе compose забирает stdin и съедает остаток этого скрипта.
docker compose run --rm -T backend node migrate.js </dev/null
docker compose up -d --wait backend frontend
docker image prune -af --filter "until=168h"
docker compose ps
REMOTE

echo "==> check"
if ! curl -fsS -o /dev/null -w "https://$PUBLIC_HOST/ -> %{http_code}\n" "https://$PUBLIC_HOST/"; then
  echo "⚠ сайт не отвечает: nginx-конфиг установлен?" >&2
fi
if ! curl -fsS -o /dev/null -w "https://$PUBLIC_HOST/api/health -> %{http_code}\n" "https://$PUBLIC_HOST/api/health"; then
  echo "⚠ /api/health не отвечает" >&2
fi

echo "==> nginx"
echo "Конфиг для установки: $APP_DIR/deploy/nginx.site.conf"
echo "Поставить от root:"
echo "  cp $APP_DIR/deploy/nginx.site.conf /etc/nginx/sites-available/$PUBLIC_HOST.conf"
echo "  nginx -t && systemctl reload nginx"
