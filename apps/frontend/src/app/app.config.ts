import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  provideClientHydration,
  withEventReplay,
  withNoHttpTransferCache,
} from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { appRoutes } from './app.routes';
import {
  ssrApiUrlInterceptor,
  ssrCookieInterceptor,
  ssrSyncCookiesInterceptor,
  ssrTransferCacheInterceptor,
} from '../ssr-utils';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(
      withEventReplay(),
      // Use custom transfer cache cach policy, see ssrTransferCacheInterceptor
      withNoHttpTransferCache(),
    ),
    // ssrCookieInterceptor идёт перед ssrApiUrlInterceptor: он матчит ещё относительный `/api`-URL
    provideHttpClient(
      withFetch(),
      withInterceptors([
        ssrSyncCookiesInterceptor,
        ssrCookieInterceptor,
        ssrApiUrlInterceptor,
        ssrTransferCacheInterceptor,
      ]),
    ),
    provideTaiga(),
    provideRouter(appRoutes, withComponentInputBinding()),
  ],
};
