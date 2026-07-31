import { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { guestGuard } from './core/auth/guest.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Sign in | Mini Jira',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/login/login').then((component) => component.Login),
  },
  {
    path: 'register',
    title: 'Create account | Mini Jira',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/register/register').then((component) => component.Register),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layout/app-shell/app-shell').then((component) => component.AppShell),
    children: [
      {
        path: '',
        title: 'Workspace | Mini Jira',
        loadComponent: () =>
          import('./features/workspace/pages/workspace-home/workspace-home').then(
            (component) => component.WorkspaceHome,
          ),
      },
      {
        path: 'projects/:projectId',
        title: 'Project | Mini Jira',
        loadComponent: () =>
          import('./features/projects/pages/project-details/project-details').then(
            (component) => component.ProjectDetails,
          ),
      },
      {
        path: 'projects/:projectId/tasks',
        title: 'Task board | Mini Jira',
        loadComponent: () =>
          import('./features/tasks/pages/task-board/task-board').then(
            (component) => component.TaskBoard,
          ),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
