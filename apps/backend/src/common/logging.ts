import { randomUUID } from 'node:crypto';
import type { IncomingHttpHeaders, IncomingMessage, ServerResponse } from 'node:http';
import type { Params } from 'nestjs-pino';
import { stdTimeFunctions } from 'pino';
import type { Options } from 'pino-http';

/** Levels pino accepts in LOG_LEVEL. */
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
type LogLevel = (typeof LOG_LEVELS)[number];

/** Container probes hit these paths often; their 2xx answers are logged at debug. */
const DEFAULT_QUIET_PREFIXES = ['/api/health'];

type LoggedRequest = IncomingMessage & {
  id?: string | number;
  /** Express getter honoring `trust proxy`. */
  ip?: string;
  user?: Express.User;
};

/**
 * pino-http wraps custom serializers, so `req` is already the flattened
 * pino-std-serializers request; the raw IncomingMessage is available as `raw`.
 */
type SerializedRequest = {
  id?: string | number;
  method?: string;
  url?: string;
  query?: Record<string, unknown>;
  headers: IncomingHttpHeaders;
  remoteAddress?: string;
  raw?: LoggedRequest;
};

export function pathOf(url: string | undefined): string {
  return (url ?? '').split('?')[0];
}

/**
 * Level of the access-log line: 5xx -> error, 4xx -> warn, quiet path -> debug.
 */
export function logLevelForStatus(
  status: number,
  path: string,
  quietPrefixes: readonly string[] = DEFAULT_QUIET_PREFIXES,
): 'error' | 'warn' | 'info' | 'debug' {
  if (status >= 500) {
    return 'error';
  }
  if (status >= 400) {
    return 'warn';
  }
  return quietPrefixes.some((prefix) => path.startsWith(prefix)) ? 'debug' : 'info';
}

/**
 * Flat request shape of the access log. Headers (cookies, authorization) are
 * deliberately left out: request bodies and credentials never reach the log.
 */
export function requestSerializer(req: SerializedRequest) {
  return {
    id: req.id,
    method: req.method,
    path: pathOf(req.url),
    query: req.query ?? queryOf(req.url),
    ip: req.raw?.ip ?? req.remoteAddress,
    userAgent: req.headers['user-agent'],
  };
}

/** Response shape of the access log. */
export function responseSerializer(res: ServerResponse) {
  return { status: res.statusCode };
}

/** Auth facts and payload size, attached to the access-log line. */
export function requestProps(req: LoggedRequest, res: ServerResponse): object {
  const user = req.user;
  const contentLength = Number(res.getHeader('content-length'));

  return {
    ...(user ? { userId: user.id, userLogin: user.login } : {}),
    ...(Number.isFinite(contentLength) ? { bytes: contentLength } : {}),
  };
}

/** Reuses the incoming X-Request-Id and echoes the id back in the response. */
export function genRequestId(req: IncomingMessage, res: ServerResponse): string {
  const header = req.headers['x-request-id'];
  const id = (Array.isArray(header) ? header[0] : header) || randomUUID();
  res.setHeader('X-Request-Id', id);
  return id;
}

export function loggerLevel(value: string | undefined): LogLevel {
  return LOG_LEVELS.includes(value as LogLevel) ? (value as LogLevel) : 'info';
}

/** JSON lines in containers; pretty output only for a local TTY (or LOG_PRETTY=true). */
function prettyTransport(env: NodeJS.ProcessEnv): Options['transport'] {
  if (env.NODE_ENV === 'production' || env.LOG_PRETTY === 'false') {
    return undefined;
  }
  if (env.LOG_PRETTY !== 'true' && !process.stdout.isTTY) {
    return undefined;
  }
  return {
    target: 'pino-pretty',
    options: { colorize: true, translateTime: 'SYS:HH:MM:ss.l', singleLine: true, ignore: 'pid,hostname' },
  };
}

function queryOf(url: string | undefined): Record<string, string> | undefined {
  const query = (url ?? '').split('?')[1];
  return query ? Object.fromEntries(new URLSearchParams(query)) : undefined;
}

export function createRequestLoggingParams(env: NodeJS.ProcessEnv = process.env): Params {
  const quietPrefixes = (env.LOG_HTTP_QUIET ?? DEFAULT_QUIET_PREFIXES.join(','))
    .split(',')
    .map((prefix) => prefix.trim())
    .filter(Boolean);

  const pinoHttp: Options = {
    level: loggerLevel(env.LOG_LEVEL),
    // ISO timestamps instead of the pino default (epoch millis)
    timestamp: stdTimeFunctions.isoTime,
    genReqId: genRequestId,
    customAttributeKeys: { responseTime: 'durationMs' },
    serializers: { req: requestSerializer, res: responseSerializer },
    customProps: requestProps,
    customLogLevel: (req, res, error) =>
      error ? 'error' : logLevelForStatus(res.statusCode, pathOf(req.url), quietPrefixes),
    transport: prettyTransport(env),
  };

  return { pinoHttp };
}
