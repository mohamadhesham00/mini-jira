import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiClient } from '../http/api-client';
import { ApiResponse } from '../models/api-response';
import { AuthSession, AuthUser } from './auth.models';
import { AuthService } from './auth.service';
import { TokenStorage } from './token-storage';

describe('AuthService', () => {
  const user: AuthUser = {
    id: 'user-id',
    name: 'Mona Hassan',
    email: 'mona@example.com',
    createdAt: '2026-07-31T08:00:00.000Z',
  };
  const session: AuthSession = {
    token: 'signed-jwt',
    user,
  };
  const response = <T>(data: T): ApiResponse<T> => ({
    isSuccess: true,
    message: 'Success',
    data,
    error: null,
  });
  let api: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
  };
  let auth: AuthService;
  let tokenStorage: TokenStorage;

  beforeEach(() => {
    localStorage.clear();
    api = {
      get: vi.fn(),
      post: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: ApiClient, useValue: api }],
    });
    auth = TestBed.inject(AuthService);
    tokenStorage = TestBed.inject(TokenStorage);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('stores the session returned by login', async () => {
    api.post.mockReturnValue(of(response(session)));

    await expect(
      firstValueFrom(auth.login({ email: user.email, password: 'StrongPass1' })),
    ).resolves.toEqual(user);
    expect(api.post).toHaveBeenCalledWith('auth/login', {
      email: user.email,
      password: 'StrongPass1',
    });
    expect(tokenStorage.token()).toBe('signed-jwt');
    expect(auth.currentUser()).toEqual(user);
    expect(auth.isAuthenticated()).toBe(true);
  });

  it('loads a current user and clears the session on logout', async () => {
    tokenStorage.set('stored-jwt');
    api.get.mockReturnValue(of(response(user)));

    await expect(firstValueFrom(auth.loadCurrentUser())).resolves.toEqual(user);
    expect(auth.currentUser()).toEqual(user);

    auth.logout();

    expect(tokenStorage.token()).toBeNull();
    expect(auth.currentUser()).toBeNull();
    expect(auth.isAuthenticated()).toBe(false);
  });
});
