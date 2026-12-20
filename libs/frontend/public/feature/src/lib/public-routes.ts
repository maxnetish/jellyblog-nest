import { Routes } from '@angular/router';
import { postPageResolver } from './post-page/post-page.resolver';

export const publicChildRoutes: Routes = [
  { path: '', redirectTo: 'posts', pathMatch: 'full' },
  {
    path: 'posts',
    loadComponent: () => import('./posts-page/posts-page').then((m) => m.PostsPage),
  },
  {
    path: 'post/:slug',
    loadComponent: () => import('./post-page/post-page').then((m) => m.PostPage),
    resolve: {
      postData: postPageResolver,
    },
  },
];