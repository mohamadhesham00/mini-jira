import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { ApiResponse } from '../models/api-response';
import { ApiClientError } from './api-client-error';

export const apiErrorInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(catchError((error: unknown) => throwError(() => normalizeHttpError(error))));

function normalizeHttpError(error: unknown): ApiClientError {
  if (!(error instanceof HttpErrorResponse)) {
    return new ApiClientError('An unexpected error occurred', 0, 'UNEXPECTED_ERROR');
  }

  if (error.status === 0) {
    return new ApiClientError('Unable to connect to the server', 0, 'NETWORK_ERROR');
  }

  const response = isApiErrorResponse(error.error) ? error.error : null;
  return new ApiClientError(
    response?.message || 'The request could not be completed',
    error.status,
    response?.error?.code || 'HTTP_ERROR',
    response?.error?.details,
  );
}

function isApiErrorResponse(value: unknown): value is ApiResponse<never> {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  return (
    'isSuccess' in value &&
    value.isSuccess === false &&
    'message' in value &&
    typeof value.message === 'string' &&
    'error' in value
  );
}
