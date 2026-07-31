import { HttpErrorResponse, HttpHandlerFn, HttpRequest } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { ApiClientError } from './api-client-error';
import { apiErrorInterceptor } from './api-error.interceptor';

describe('apiErrorInterceptor', () => {
  const request = new HttpRequest('GET', '/projects');

  it('normalizes backend error envelopes', async () => {
    const next: HttpHandlerFn = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 403,
            error: {
              isSuccess: false,
              message: 'Project access denied',
              data: null,
              error: {
                code: 'PROJECT_ACCESS_DENIED',
                details: { projectId: 'project-id' },
              },
            },
          }),
      );

    await expect(firstValueFrom(apiErrorInterceptor(request, next))).rejects.toEqual(
      new ApiClientError('Project access denied', 403, 'PROJECT_ACCESS_DENIED', {
        projectId: 'project-id',
      }),
    );
  });

  it('normalizes network failures', async () => {
    const next: HttpHandlerFn = () =>
      throwError(
        () =>
          new HttpErrorResponse({
            status: 0,
            error: new ProgressEvent('error'),
          }),
      );

    await expect(firstValueFrom(apiErrorInterceptor(request, next))).rejects.toEqual(
      new ApiClientError('Unable to connect to the server', 0, 'NETWORK_ERROR'),
    );
  });
});
