import { TestBed } from '@angular/core/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { AuthUser } from './auth.models';
import { AuthService } from './auth.service';
import { guestGuard } from './guest.guard';

describe('guestGuard', () => {
  const user: AuthUser = {
    id: 'user-id',
    name: 'Mona Hassan',
    email: 'mona@example.com',
    createdAt: '2026-07-31T08:00:00.000Z',
  };
  let auth: {
    currentUser: ReturnType<typeof vi.fn>;
    isAuthenticated: ReturnType<typeof vi.fn>;
    loadCurrentUser: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    auth = {
      currentUser: vi.fn().mockReturnValue(null),
      isAuthenticated: vi.fn().mockReturnValue(false),
      loadCurrentUser: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: auth,
        },
      ],
    });
  });

  it('allows users without a session to visit authentication pages', () => {
    const result = TestBed.runInInjectionContext(() => guestGuard(null!, null!));

    expect(result).toBe(true);
  });

  it('redirects a known authenticated user to the workspace', () => {
    auth.currentUser.mockReturnValue(user);

    const result = TestBed.runInInjectionContext(() => guestGuard(null!, null!));

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe('/');
  });

  it('allows login when a stored token is no longer valid', async () => {
    auth.isAuthenticated.mockReturnValue(true);
    auth.loadCurrentUser.mockReturnValue(throwError(() => new Error('Expired token')));

    const result = TestBed.runInInjectionContext(() => guestGuard(null!, null!));

    await expect(firstValueFrom(result as ReturnType<typeof of>)).resolves.toBe(true);
  });
});
