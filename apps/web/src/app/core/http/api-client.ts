import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-base-url';
import { ApiResponse } from '../models/api-response';

export type QueryValue = string | number | boolean | null | undefined;
export type QueryParameters = Record<string, QueryValue>;

@Injectable({ providedIn: 'root' })
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL).replace(/\/+$/, '');

  get<T>(path: string, query: QueryParameters = {}): Observable<ApiResponse<T>> {
    return this.http.get<ApiResponse<T>>(this.url(path), {
      params: this.params(query),
    });
  }

  post<TResponse, TBody>(path: string, body: TBody): Observable<ApiResponse<TResponse>> {
    return this.http.post<ApiResponse<TResponse>>(this.url(path), body);
  }

  patch<TResponse, TBody>(path: string, body: TBody): Observable<ApiResponse<TResponse>> {
    return this.http.patch<ApiResponse<TResponse>>(this.url(path), body);
  }

  delete<T>(path: string): Observable<ApiResponse<T>> {
    return this.http.delete<ApiResponse<T>>(this.url(path));
  }

  private url(path: string): string {
    return `${this.baseUrl}/${path.replace(/^\/+/, '')}`;
  }

  private params(query: QueryParameters): HttpParams {
    return Object.entries(query).reduce((params, [key, value]) => {
      if (value === null || value === undefined || value === '') {
        return params;
      }

      return params.set(key, String(value));
    }, new HttpParams());
  }
}
