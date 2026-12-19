import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { join } from 'node:path';
import { environment } from './environments/environment';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine({
  // TODO: This is a security-sensitive option. Remove if not needed. For more information, see https://angular.dev/best-practices/security#configuring-trusted-proxy-headers
  trustProxyHeaders: ['x-forwarded-host', 'x-forwarded-proto'],
});

if (!environment.production) {
  app.use(
    '/api',
    createProxyMiddleware({
      target: `${environment.backendProxy}/api`,
      changeOrigin: true,
    }),
  );
}

app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

app.use((req, res, next) => {
  const requestContext = { setCookies: [] as string[] };
  angularApp
    .handle(req, requestContext)
    .then(async (response) => {
      if (!response) {
        next();
        return;
      }

      // Куки, ротированные бэкендом во время SSR, доставляем браузеру:
      // authInterceptor складывает Set-Cookie из 401-ответов в REQUEST_CONTEXT,
      // а writeResponseToNodeResponse вызывает res.setHeader для заголовков SSR.
      if (requestContext.setCookies.length > 0) {
        const originalSetHeader = res.setHeader.bind(res);
        let setHeaderModified = false;

        try {
          if (response.headers.has('set-cookie')) {
            res.setHeader = ((name: string, value: string | number | readonly string[]) => {
              if (name.toLowerCase() === 'set-cookie' && !setHeaderModified) {
                const existing = Array.isArray(value) ? value : [value as string];
                originalSetHeader(name, [...existing, ...requestContext.setCookies]);
                setHeaderModified = true;
              } else {
                originalSetHeader(name, value);
              }
            }) as typeof res.setHeader;
          } else {
            res.setHeader('set-cookie', requestContext.setCookies);
          }

          await writeResponseToNodeResponse(response, res);
        } finally {
          if (setHeaderModified) {
            res.setHeader = originalSetHeader;
          }
        }
      } else {
        await writeResponseToNodeResponse(response, res);
      }
    })
    .catch(next);
});

if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  const server = app.listen(port, async (error?: Error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
    // Set when Nx waits for this server to be ready
    if (process.env['NX_READY_SIGNAL_SOCKET']) {
      try {
        // Function keeps TypeScript and bundlers from rewriting or bundling the import
        const load = new Function('s', 'return import(s)') as (s: string) => Promise<{ emitReadySignal(server: unknown): boolean }>;
        (await load('@nx/js/ready-signal')).emitReadySignal(server);
      } catch {
        // @nx/js isn't installed
      }
    }
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
