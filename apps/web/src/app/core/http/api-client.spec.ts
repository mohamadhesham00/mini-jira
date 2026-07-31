import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from '../config/api-base-url';
import { ApiClient } from './api-client';

describe('ApiClient', () => {
  let client: ApiClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        ApiClient,
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://localhost:3000/api/v1/' },
      ],
    });

    client = TestBed.inject(ApiClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('normalizes paths and serializes useful query values', () => {
    client
      .get('/tasks', {
        page: 1,
        done: false,
        search: '',
        assignee: null,
      })
      .subscribe();

    const request = http.expectOne('http://localhost:3000/api/v1/tasks?page=1&done=false');
    expect(request.request.method).toBe('GET');
    request.flush({
      isSuccess: true,
      message: 'Success',
      data: [],
      error: null,
    });
  });
});
