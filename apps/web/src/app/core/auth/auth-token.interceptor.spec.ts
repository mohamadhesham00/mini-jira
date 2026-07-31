import { HttpHandlerFn, HttpRequest, HttpResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { ApiClientError } from '../http/api-client-error';
import { authTokenInterceptor } from './auth-token.interceptor';
import { TokenStorage } from './token-storage';

describe('authTokenInterceptor', () => {
  let tokenStorage: TokenStorage;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    tokenStorage = TestBed.inject(TokenStorage);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('adds the stored token to outgoing requests', async () => {
    tokenStorage.set('signed-jwt');
    const request = new HttpRequest('GET', '/api/v1/projects');
    const next: HttpHandlerFn = (handledRequest) => {
      expect(handledRequest.headers.get('Authorization')).toBe('Bearer signed-jwt');
      return of(new HttpResponse({ status: 200 }));
    };

    await firstValueFrom(TestBed.runInInjectionContext(() => authTokenInterceptor(request, next)));
  });

  it('clears an invalid stored session', async () => {
    tokenStorage.set('expired-jwt');
    const request = new HttpRequest('GET', '/api/v1/auth/me');
    const next: HttpHandlerFn = () =>
      throwError(() => new ApiClientError('Invalid token', 401, 'INVALID_TOKEN'));

    await expect(
      firstValueFrom(TestBed.runInInjectionContext(() => authTokenInterceptor(request, next))),
    ).rejects.toBeInstanceOf(ApiClientError);
    expect(tokenStorage.token()).toBeNull();
  });
});
