import {
  HttpErrorResponse,
  HttpEvent,
  HttpHandlerFn,
  HttpHeaders,
  HttpRequest,
  HttpResponse,
} from '@angular/common/http';
import { RESPONSE_INIT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { ssrSyncCookiesInterceptor } from './ssr-sync-cookies-interceptor';

function intercept(next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
  return TestBed.runInInjectionContext(() =>
    ssrSyncCookiesInterceptor(new HttpRequest<unknown>('GET', '/api/auth/user'), next),
  );
}

function response(headers: HttpHeaders): HttpResponse<unknown> {
  return new HttpResponse({ status: 200, headers });
}

function setup(responseInit: { headers: Headers }): void {
  TestBed.configureTestingModule({
    providers: [{ provide: RESPONSE_INIT, useValue: responseInit }],
  });
}

describe('ssrSyncCookiesInterceptor', () => {
  it('appends cookies from a successful response and keeps other headers', async () => {
    const responseInit = { headers: new Headers({ 'content-type': 'text/html' }) };
    setup(responseInit);

    await firstValueFrom(
      intercept(() => of(response(new HttpHeaders({ 'set-cookie': ['access=1', 'refresh=2'] })))),
    );

    const headers = new Headers(responseInit.headers);

    expect(headers.get('content-type')).toBe('text/html');
    expect(headers.getSetCookie()).toEqual(['access=1', 'refresh=2']);
  });

  it('appends cookies from an error response', async () => {
    const responseInit = { headers: new Headers() };
    setup(responseInit);
    const error = new HttpErrorResponse({
      status: 401,
      headers: new HttpHeaders({ 'set-cookie': ['access=1', 'refresh=2'] }),
    });

    await expect(firstValueFrom(intercept(() => throwError(() => error)))).rejects.toBe(error);

    expect(new Headers(responseInit.headers).getSetCookie()).toEqual(['access=1', 'refresh=2']);
  });

  it('leaves the headers untouched when the response has no cookies', async () => {
    const responseInit = { headers: new Headers({ 'content-type': 'text/html' }) };
    setup(responseInit);

    await firstValueFrom(intercept(() => of(response(new HttpHeaders()))));

    expect(responseInit.headers).toBeInstanceOf(Headers);
    expect(responseInit.headers.get('content-type')).toBe('text/html');
    expect(responseInit.headers.getSetCookie()).toEqual([]);
  });

  it('passes requests through when RESPONSE_INIT is not available', async () => {
    TestBed.configureTestingModule({});

    const event = await firstValueFrom(
      intercept(() => of(response(new HttpHeaders({ 'set-cookie': 'access=1' })))),
    );

    expect(event).toBeInstanceOf(HttpResponse);
  });
});
