import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideTaiga } from '@taiga-ui/core';
import { ssrSyncCookiesInterceptor, ssrApiUrlInterceptor, ssrCookieInterceptor } from '@jellyblog/frontend/auth/data-access';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(withEventReplay()),
    // ssrCookieInterceptor идёт перед ssrApiUrlInterceptor: он матчит ещё относительный `/api`-URL
    provideHttpClient(withFetch(), withInterceptors([ssrSyncCookiesInterceptor, ssrCookieInterceptor, ssrApiUrlInterceptor])),
    provideTaiga(),
    provideRouter(appRoutes, withComponentInputBinding()),
  ],
};
