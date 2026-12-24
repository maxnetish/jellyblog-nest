import { Controller, Get } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PinoLogger } from 'nestjs-pino';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from '../src/app/app.module';
import { InvalidJsonFilter } from '../src/common/invalid-json.filter';
import {
  createRequestLoggingParams,
  genRequestId,
  loggerLevel,
  logLevelForStatus,
  requestProps,
  requestSerializer,
  responseSerializer,
} from '../src/common/logging';
import { type AuthTestServer, createAuthTestServer } from './helpers/test-server';

type SerializedRequestArgs = Parameters<typeof requestSerializer>;
type ResponseArgs = Parameters<typeof responseSerializer>;

function fakeRequest(overrides: Record<string, unknown> = {}) {
  return {
    id: 'req-1',
    method: 'GET',
    url: '/api/posts?page=2&tags=a&tags=b',
    headers: { 'user-agent': 'vitest' },
    remoteAddress: '127.0.0.1',
    ...overrides,
  } as unknown as SerializedRequestArgs[0];
}

function fakeResponse(overrides: Record<string, unknown> = {}) {
  return {
    statusCode: 200,
    getHeader: () => undefined,
    setHeader: () => undefined,
    ...overrides,
  } as unknown as ResponseArgs[0];
}

type AccessLogOptions = {
  level: string;
  transport?: unknown;
  customLogLevel: (req: object, res: object, err?: unknown) => string;
};

function accessLogOptions(env: NodeJS.ProcessEnv): AccessLogOptions {
  return createRequestLoggingParams(env).pinoHttp as unknown as AccessLogOptions;
}

describe('logging config', () => {
  it('derives the level from the status', () => {
    expect(logLevelForStatus(500, '/api/posts')).toBe('error');
    expect(logLevelForStatus(404, '/api/posts')).toBe('warn');
    expect(logLevelForStatus(200, '/api/posts')).toBe('info');
    expect(logLevelForStatus(200, '/api/health')).toBe('debug');
    expect(logLevelForStatus(200, '/api/other', ['/api/other'])).toBe('debug');
  });

  it('falls back to info for an unknown LOG_LEVEL', () => {
    expect(loggerLevel('silent')).toBe('silent');
    expect(loggerLevel('verbose')).toBe('info');
    expect(loggerLevel(undefined)).toBe('info');
  });

  it('keeps JSON output in production and pretty output only on demand', () => {
    expect(accessLogOptions({ NODE_ENV: 'production', LOG_PRETTY: 'true' }).transport).toBeUndefined();
    expect(accessLogOptions({ NODE_ENV: 'development', LOG_PRETTY: 'true' }).transport).toEqual(
      expect.objectContaining({ target: 'pino-pretty' }),
    );
    expect(accessLogOptions({ NODE_ENV: 'development', LOG_PRETTY: 'false' }).transport).toBeUndefined();
  });

  it('applies LOG_LEVEL and LOG_HTTP_QUIET to the access log', () => {
    const options = accessLogOptions({ LOG_LEVEL: 'warn', LOG_HTTP_QUIET: '/api/health,/api/ping' });
    const levelFor = (url: string, statusCode: number) =>
      options.customLogLevel(fakeRequest({ url }), fakeResponse({ statusCode }));

    expect(options.level).toBe('warn');
    expect(levelFor('/api/ping', 200)).toBe('debug');
    expect(levelFor('/api/posts', 200)).toBe('info');
    expect(levelFor('/api/posts', 404)).toBe('warn');
    expect(levelFor('/api/posts', 503)).toBe('error');
  });
});

describe('request serializer', () => {
  it('flattens request facts without headers, cookies or authorization', () => {
    const serialized = requestSerializer(fakeRequest());

    expect(serialized).toEqual({
      id: 'req-1',
      method: 'GET',
      path: '/api/posts',
      query: { page: '2', tags: 'b' },
      ip: '127.0.0.1',
      userAgent: 'vitest',
    });
    expect(serialized).not.toHaveProperty('headers');
  });

  it('prefers the express ip getter (trust proxy) and omits an empty query', () => {
    const serialized = requestSerializer(
      fakeRequest({ url: '/api/posts', raw: { ip: '203.0.113.7' } }),
    );

    expect(serialized.ip).toBe('203.0.113.7');
    expect(serialized.query).toBeUndefined();
  });

  it('serializes the response status only', () => {
    expect(responseSerializer(fakeResponse({ statusCode: 201 }))).toEqual({ status: 201 });
  });
});

describe('request props', () => {
  it('adds the authenticated user and the payload size', () => {
    const props = requestProps(
      fakeRequest({ user: { id: 'u1', login: 'alice' } }),
      fakeResponse({ getHeader: () => '1043' }),
    );

    expect(props).toEqual({ userId: 'u1', userLogin: 'alice', bytes: 1043 });
  });

  it('omits the user and bytes when they are absent', () => {
    expect(requestProps(fakeRequest(), fakeResponse())).toEqual({});
  });
});

describe('request id', () => {
  it('reuses the incoming X-Request-Id and echoes it back', () => {
    const setHeader = vi.fn();
    const id = genRequestId(
      fakeRequest({ headers: { 'x-request-id': 'abc-123' } }) as unknown as Parameters<typeof genRequestId>[0],
      { setHeader } as unknown as Parameters<typeof genRequestId>[1],
    );

    expect(id).toBe('abc-123');
    expect(setHeader).toHaveBeenCalledWith('X-Request-Id', 'abc-123');
  });

  it('generates a uuid when the header is missing', () => {
    const id = genRequestId(
      fakeRequest({ headers: {} }) as unknown as Parameters<typeof genRequestId>[0],
      { setHeader: () => undefined } as unknown as Parameters<typeof genRequestId>[1],
    );

    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });
});

describe('request id over HTTP', () => {
  let server: AuthTestServer;

  beforeAll(async () => {
    server = await createAuthTestServer();
  });

  afterAll(async () => {
    await server.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('echoes the incoming X-Request-Id', async () => {
    const res = await server.request.get('/api/health').set('X-Request-Id', 'abc-123').expect(200);

    expect(res.headers['x-request-id']).toBe('abc-123');
  });

  it('generates a request id when the header is missing', async () => {
    const res = await server.request.get('/api/health').expect(200);

    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });
});

@Controller('boom')
class BoomController {
  @Get()
  boom(): never {
    throw new Error('boom');
  }
}

describe('server error logging', () => {
  let app: Awaited<ReturnType<typeof createBoomApp>>;

  async function createBoomApp() {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [BoomController],
    }).compile();
    const nestApp = moduleRef.createNestApplication();
    nestApp.setGlobalPrefix('api');
    nestApp.useGlobalFilters(new InvalidJsonFilter());
    await nestApp.init();
    return nestApp;
  }

  beforeAll(async () => {
    app = await createBoomApp();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs a 500 with the error and still returns the default response', async () => {
    const errorSpy = vi.spyOn(PinoLogger.prototype, 'error');

    const res = await request(app.getHttpServer()).get('/api/boom').expect(500);

    expect(res.body).toEqual({ statusCode: 500, message: 'Internal server error' });
    expect(errorSpy).toHaveBeenCalledWith(
      { err: expect.objectContaining({ message: 'boom', stack: expect.any(String) }) },
      'request failed',
    );
  });
});
