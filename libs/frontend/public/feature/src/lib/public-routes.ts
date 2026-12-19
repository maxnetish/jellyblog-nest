import { Routes } from '@angular/router';

export const publicChildRoutes: Routes = [
  { path: '', redirectTo: 'posts', pathMatch: 'full' },
  {
    path: 'posts',
    loadComponent: () => import('@jellyblog/frontend/posts/feature').then((m) => m.PostsPage),
  },
];