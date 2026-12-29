import { HttpEvent, HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of } from 'rxjs';
import { buildCacheKey, ssrTransferCacheInterceptor } from './ssr-transfer-cache-interceptor';

const response = { content: [{ id: '1' }] };

function httpRequest(method: string, url: string, body: unknown = null): HttpRequest<unknown> {
  return new HttpRequest<unknown>(method, url, body);
}

function stateKey(req: HttpRequest<unknown>) {
  return makeStateKey<unknown>(buildCacheKey(req));
}

function intercept(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
  return TestBed.runInInjectionContext(() => ssrTransferCacheInterceptor(req, next));
}

function setup(platform: 'browser' | 'server'): TransferState {
  TestBed.configureTestingModule({
    providers: [{provide: PLATFORM_ID, useValue: platform}],
  });

  return TestBed.inject(TransferState);
}

describe('ssrTransferCacheInterceptor', () => {
  it('builds the same cache key for absolute /api urls and relative ones', () => {
    const absolute = httpRequest('GET', 'http://backend:3000/api/public/posts?page=1');
    const relative = httpRequest('GET', '/api/public/posts?page=1');

    expect(buildCacheKey(absolute)).toBe('HTTP_GET_/public/posts?page=1');
    expect(buildCacheKey(relative)).toBe('HTTP_GET_/public/posts?page=1');
  });

  it('builds a different cache key for a different body', () => {
    const first = httpRequest('POST', '/api/auth/login', {login: 'alice'});
    const second = httpRequest('POST', '/api/auth/login', {login: 'bob'});

    expect(buildCacheKey(first)).not.toBe(buildCacheKey(second));
    expect(buildCacheKey(first)).toBe(buildCacheKey(httpRequest('POST', '/api/auth/login', {login: 'alice'})));
  });

  it('serves the cached body once, then goes to the network', async () => {
    const transferState = setup('browser');
    const req = httpRequest('GET', '/api/public/posts?page=1');
    const key = stateKey(req);
    const next = vi.fn<HttpHandlerFn>(() => of(new HttpResponse({body: response})));
    transferState.set(key, response);

    // Гидратация: данные пришли с сервера, запроса нет, ключ одноразовый
    const cached = await firstValueFrom(intercept(req, next));

    expect(next).not.toHaveBeenCalled();
    expect((cached as HttpResponse<unknown>).body).toEqual(response);
    expect(transferState.hasKey(key)).toBe(false);

    // Следующая загрузка идёт в сеть
    await firstValueFrom(intercept(req, next));

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('puts the response into the transfer state during server-side rendering', async () => {
    const transferState = setup('server');
    const req = httpRequest('GET', '/api/public/posts?page=1');
    const next = vi.fn<HttpHandlerFn>(() => of(new HttpResponse({body: response})));

    await firstValueFrom(intercept(req, next));

    expect(next).toHaveBeenCalledTimes(1);
    expect(transferState.get(stateKey(req), null)).toEqual(response);
  });

  it('passes other methods through without touching the transfer state', async () => {
    const transferState = setup('server');
    const req = httpRequest('DELETE', '/api/public/posts/1');
    const next = vi.fn<HttpHandlerFn>(() => of(new HttpResponse({body: null})));

    await firstValueFrom(intercept(req, next));

    expect(next).toHaveBeenCalledTimes(1);
    expect(transferState.hasKey(stateKey(req))).toBe(false);
  });
});
