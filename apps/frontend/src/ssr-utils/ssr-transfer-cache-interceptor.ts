import { HttpInterceptorFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { inject, makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { of, tap } from 'rxjs';

// Easy hash (FNV-1a)
function hashBody(body: unknown): string {
  if (body == null) return '';

  const str = typeof body === 'string' ? body : JSON.stringify(body);
  let hash = 2166136261;

  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return `_${(hash >>> 0).toString(36)}`;
}

/**
 * Tranfer key policy
 */
export function buildCacheKey(req: HttpRequest<unknown>): string {
  // 1. Убираем протокол и домен (http://backend:3000/api/users?a=1 -> /api/users?a=1)
  // 2. Убираем префикс /api, если он есть (/api/users?a=1 -> /users?a=1)
  // т.к. на бэке и на клиенте урлы разные, см. соседние интерцепторы.
  const normalizedUrl = req.urlWithParams
    .replace(/^https?:\/\/[^/]+/, '')
    .replace(/^\/api(?=\/|\?|$)/, '');

  // 3. Добавляем хэш тела, если оно есть (актуально для POST)
  const bodyPart = hashBody(req.body);

  // игнорируем заголовки и куки
  // это не очень безопасно: если какой нибудь reverse proxy закеширует
  // кастомизированную страницу, то кастомизированную страницу может получить другой пользак.
  // Короче, надо на сервере это учитывать, страницы SSR не должны кешироваться (если в них есть авторизационные куки).

  return `HTTP_${req.method}_${normalizedUrl}${bodyPart}`;
}

export const ssrTransferCacheInterceptor: HttpInterceptorFn = (req, next) => {
  // Кэшируем только нужные запросы (GET, POST)
  if (req.method !== 'GET' && req.method !== 'POST') {
    return next(req);
  }

  const transferState = inject(TransferState);
  const isServer = isPlatformServer(inject(PLATFORM_ID));
  const key = makeStateKey<unknown>(buildCacheKey(req));

  // На клиенте: читаем из TransferState и удаляем ключ (чтобы последующие запросы шли в сеть)
  if (!isServer && transferState.hasKey(key)) {
    const cachedBody = transferState.get(key, null);
    transferState.remove(key);
    return of(new HttpResponse({ body: cachedBody, status: 200, url: req.url }));
  }

  // На сервере: выполняем запрос и сохраняем результат
  return next(req).pipe(
    tap((event) => {
      if (isServer && event instanceof HttpResponse) {
        transferState.set(key, event.body);
      }
    }),
  );
};
