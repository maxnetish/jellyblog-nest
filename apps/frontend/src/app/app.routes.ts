import { Route } from '@angular/router';

export const appRoutes: Route[] = [
  {
    title: 'Jellyblog',
    path: '',
    loadComponent: () =>
      import('@jellyblog/frontend/public/feature').then((m) => m.PublicRootPage),
    loadChildren: () =>
      import('@jellyblog/frontend/public/feature').then((m) => m.publicChildRoutes),
  },
  {
    path: 'admin',
    loadComponent: () =>
      import('@jellyblog/frontend/admin/feature').then((m) => m.AdminRootPage),
    loadChildren: () =>
      import('@jellyblog/frontend/admin/feature').then((m) => m.adminChildRoutes),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('@jellyblog/frontend/auth/feature').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('@jellyblog/frontend/auth/feature').then((m) => m.LoginComponent),
  },
];
