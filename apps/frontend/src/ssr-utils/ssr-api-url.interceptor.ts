import { HttpInterceptorFn } from '@angular/common/http';
import { isPlatformServer } from '@angular/common';
import { inject, InjectionToken, PLATFORM_ID } from '@angular/core';
import { API_URL } from '@jellyblog/frontend/util';

/**
 * Внутренний адрес бэкенда для SSR (в браузере не провайдится).
 * Приходит из `INTERNAL_API_URL`, в контейнере — `http://backend:3000`.
 */
export const SERVER_API_URL = new InjectionToken<string>('SERVER_API_URL');

/**
 * Дописывает внутренний адрес к относительным `/api/...` запросам на сервере.
 *
 * **Почему это нужно:** `API_URL = '/api'`, в браузере относительный URL — норма,
 * но в Node `fetch('/api/posts')` падает с `Failed to parse URL`, и SSR-страницы
 * рендерятся без данных.
 *
 * Регистрируется **после** `ssrCookieInterceptor`: тот матчит `req.url.startsWith('/api')`
 * и должен увидеть ещё относительный URL.
 */
export const ssrApiUrlInterceptor: HttpInterceptorFn = (req, next) => {
  const platformId = inject(PLATFORM_ID);
  const serverApiUrl = inject(SERVER_API_URL, { optional: true });

  if (isPlatformServer(platformId) && serverApiUrl && req.url.startsWith(API_URL)) {
    req = req.clone({ url: `${serverApiUrl}${req.url}` });
  }

  return next(req);
};
