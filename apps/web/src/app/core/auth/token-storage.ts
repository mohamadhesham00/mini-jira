import { Injectable, signal } from '@angular/core';

const TOKEN_KEY = 'mini-jira.access-token';

@Injectable({ providedIn: 'root' })
export class TokenStorage {
  private readonly storedToken = signal(this.read());

  readonly token = this.storedToken.asReadonly();

  set(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
    this.storedToken.set(token);
  }

  clear(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.storedToken.set(null);
  }

  private read(): string | null {
    return typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_KEY);
  }
}
