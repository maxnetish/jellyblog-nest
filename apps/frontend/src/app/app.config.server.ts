import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { provideUniversal } from '@ng-web-apis/universal';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { SERVER_API_URL } from '../ssr-utils';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    provideUniversal(),
    // Внутренний адрес бэкенда для SSR-фетчей (в контейнере: http://backend:3000)
    { provide: SERVER_API_URL, useValue: process.env['INTERNAL_API_URL'] ?? 'http://127.0.0.1:3000' },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
