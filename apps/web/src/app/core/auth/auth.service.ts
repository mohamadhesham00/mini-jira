import { computed, inject, Injectable, signal } from '@angular/core';
import { map, Observable, tap } from 'rxjs';
import { ApiClient } from '../http/api-client';
import { AuthSession, AuthUser, LoginCredentials, RegisterDetails } from './auth.models';
import { TokenStorage } from './token-storage';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiClient);
  private readonly tokenStorage = inject(TokenStorage);
  private readonly currentUserState = signal<AuthUser | null>(null);

  readonly currentUser = this.currentUserState.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this.tokenStorage.token()));

  login(credentials: LoginCredentials): Observable<AuthUser> {
    return this.api.post<AuthSession, LoginCredentials>('auth/login', credentials).pipe(
      map((response) => this.requireData(response.data)),
      tap((session) => this.save(session)),
      map((session) => session.user),
    );
  }

  register(details: RegisterDetails): Observable<AuthUser> {
    return this.api.post<AuthSession, RegisterDetails>('auth/register', details).pipe(
      map((response) => this.requireData(response.data)),
      tap((session) => this.save(session)),
      map((session) => session.user),
    );
  }

  loadCurrentUser(): Observable<AuthUser> {
    return this.api.get<AuthUser>('auth/me').pipe(
      map((response) => this.requireData(response.data)),
      tap((user) => this.currentUserState.set(user)),
    );
  }

  logout(): void {
    this.tokenStorage.clear();
    this.currentUserState.set(null);
  }

  private save(session: AuthSession): void {
    this.tokenStorage.set(session.token);
    this.currentUserState.set(session.user);
  }

  private requireData<T>(data: T | null): T {
    if (data === null) {
      throw new Error('The server returned an empty authentication response');
    }

    return data;
  }
}
