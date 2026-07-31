import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ApiClientError } from '../http/api-client-error';
import { TokenStorage } from './token-storage';

export const authTokenInterceptor: HttpInterceptorFn = (request, next) => {
  const tokenStorage = inject(TokenStorage);
  const token = tokenStorage.token();
  const authenticatedRequest = token
    ? request.clone({
        setHeaders: { Authorization: `Bearer ${token}` },
      })
    : request;

  return next(authenticatedRequest).pipe(
    catchError((error: unknown) => {
      if (
        token &&
        error instanceof ApiClientError &&
        error.status === 401 &&
        !request.url.includes('/auth/login')
      ) {
        tokenStorage.clear();
      }

      return throwError(() => error);
    }),
  );
};
