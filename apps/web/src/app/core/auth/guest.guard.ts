import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const workspaceUrl = () => router.createUrlTree(['/']);

  if (auth.currentUser()) {
    return workspaceUrl();
  }

  if (!auth.isAuthenticated()) {
    return true;
  }

  return auth.loadCurrentUser().pipe(
    map(() => workspaceUrl()),
    catchError(() => of(true)),
  );
};
