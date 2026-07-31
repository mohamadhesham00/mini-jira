import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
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
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
