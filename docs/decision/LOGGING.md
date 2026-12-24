# Backend Logging

> Status: accepted 24.12.2026. Applies to the NestJS backend (`apps/backend`).

## Context

The backend runs in a container and its logs are read by the platform (`docker logs`,
Loki/ELK-style collectors). There is no log file, no rotation and no sidecar in the
application: the process writes **one JSON object per line to stdout** and the platform
owns retention, shipping and search.

## Decisions

1. **`pino` + `nestjs-pino`.** Structured JSON, log levels, request ids and redaction
   out of the box. The Nest logger is replaced via `app.useLogger(app.get(Logger))`, so
   existing `new Logger(...)` calls in services emit structured records too.
2. **The logger is configured in `AppModule`, not in `main.ts`**, so integration tests
   boot exactly the same request pipeline as production (`createAuthTestServer` does not
   call `main.ts`).
3. **One access-log line per request** (`msg: "request completed"`), written when the
   response finishes. It contains: `time`, `level`, `reqId`, `req.id`, `req.method`,
   `req.path` (without the query string), `req.query`, `req.ip`, `req.userAgent`,
   `res.status`, `durationMs`, `bytes`, and `userId`/`userLogin` when the request is
   authenticated.
4. **Levels are derived from the result:** 5xx → `error`, 4xx → `warn`, otherwise
   `info`. Successful responses on quiet prefixes (`LOG_HTTP_QUIET`, default
   `/api/health`) are logged at `debug`, so container probes do not flood the info log
   while failing probes stay visible at `warn`/`error`. `304 Not Modified` in the log is a
   normal conditional GET (Express ETag): the request is executed in full and only the
   unchanged body is not transferred; the browser then serves its cached copy.
5. **Nothing sensitive is logged.** Request/response bodies and headers never reach the
   log: no passwords, no refresh cookies, no `Authorization`, no post content. The
   serializer only picks the fields listed above.
6. **Correlation id.** `X-Request-Id` from the incoming request is reused, otherwise a
   UUID is generated; the id is echoed back in the `X-Request-Id` response header and
   appears as `reqId` in every record of that request.
7. **Server errors are logged with a stack.** `LoggingErrorInterceptor` logs 5xx and
   non-`HttpException` errors (`{ err }` with `reqId`) and rethrows, so the response is
   still produced by the regular filters. 4xx are covered by the access log.

## Environment variables

| Variable | Default | Meaning |
|---|---|---|
| `LOG_LEVEL` | `info` | `fatal`/`error`/`warn`/`info`/`debug`/`trace`/`silent` |
| `LOG_PRETTY` | auto | `true` forces pretty output, `false` forces JSON; pretty is enabled automatically on a local TTY and is always off in production |
| `LOG_HTTP_QUIET` | `/api/health` | comma-separated path prefixes logged at `debug` on success |
| `TRUST_PROXY` | unset | Express `trust proxy` value (`1`, `loopback`, …) so `req.ip` honors `X-Forwarded-For` behind a reverse proxy |

## Container notes

- Log to stdout only; do not mount log files.
- `NODE_ENV=production` keeps the output pure JSON (no `pino-pretty` worker and no
  `pino-pretty` dependency in the runtime image).
- `LOG_LEVEL=debug` is the way to see successful health probes.
- Tests set `LOG_LEVEL=silent` and `LOG_PRETTY=false` (see `apps/backend/vitest.config.mts`).
