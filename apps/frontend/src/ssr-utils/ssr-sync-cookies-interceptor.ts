import { HttpErrorResponse, HttpHeaders, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { inject, RESPONSE_INIT } from '@angular/core';
import { tap } from 'rxjs';

/**
 * Passes Set-Cookie headers from the backend to the SSR response.
 *
 * The backend rotates tokens transparently (on 200 via OptionalAuthGuard
 * and on 401 via AuthGuard), so fresh cookies must reach the browser,
 * otherwise its refresh token gets revoked and the session is lost.
 *
 * @see docs/AUTH.md
 */
export const ssrSyncCookiesInterceptor: HttpInterceptorFn = (req, next) => {
  // null in the browser, during prerender and for RenderMode.Client
  const responseInit = inject(RESPONSE_INIT, {optional: true});

  if (!responseInit) return next(req);

  const forwardCookies = (headers: HttpHeaders): void => {
    const cookies = headers.getAll('set-cookie');

    if (!cookies?.length) return;

    const outgoing = new Headers(responseInit.headers);

    for (const cookie of cookies) {
      outgoing.append('set-cookie', cookie);
    }

    responseInit.headers = outgoing;
  };

  return next(req).pipe(
    tap({
      next: (event) => {
        if (event instanceof HttpResponse) forwardCookies(event.headers);
      },
      error: (error: unknown) => {
        if (error instanceof HttpErrorResponse) forwardCookies(error.headers);
      },
    }),
  );
};
