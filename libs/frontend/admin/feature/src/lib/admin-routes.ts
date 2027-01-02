import { Routes } from '@angular/router';
import { MyProfilePageComponent } from '@jellyblog/frontend/auth/feature';
import { authGuard } from '@jellyblog/frontend/auth/data-access';
import { UnsavedChangesGuard } from '@jellyblog/frontend/posts/data-access';

export const adminChildRoutes: Routes = [
  { path: '', redirectTo: 'profile', pathMatch: 'full' },
  {
    path: 'profile',
    component: MyProfilePageComponent,
    canActivate: [authGuard()],
  },
  {
    path: 'filemanager',
    loadComponent: () => {
      return import('@jellyblog/frontend/filestorage/feature').then(
        (m) => m.FileManagerPageComponent,
      );
    },
    canActivate: [authGuard()],
  },
  {
    path: 'users',
    loadComponent: () =>
      import('@jellyblog/frontend/users/feature').then((m) => m.UsersPageComponent),
    canActivate: [authGuard({ role: ['admin'] })],
  },
  {
    path: 'posts',
    loadComponent: () =>
      import('@jellyblog/frontend/posts/feature').then((m) => m.PostsListPageComponent),
    canActivate: [authGuard({ role: ['admin', 'author'] })],
  },
  {
    path: 'posts/edit',
    loadComponent: () =>
      import('@jellyblog/frontend/posts/feature').then((m) => m.PostsEditPageComponent),
    canActivate: [authGuard({ role: ['admin', 'author'] })],
    canDeactivate: [UnsavedChangesGuard],
  },
  {
    path: 'maintenance',
    loadComponent: () => import('@jellyblog/frontend/maintenance/feature').then((m) => m.MaintenancePageComponent),
    canActivate: [authGuard({role: ['admin']})],
  },
];
