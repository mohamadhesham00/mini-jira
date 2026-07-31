import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { PaginatedResult } from '../../../core/models/api-response';
import { Task, TaskInput, TaskQuery, TaskStatusAudit } from '../models/task';

@Injectable({ providedIn: 'root' })
export class TasksApi {
  private readonly api = inject(ApiClient);

  // ── Task collection ────────────────────────────────────────────────────────

  list(projectId: string, query: TaskQuery): Observable<PaginatedResult<Task>> {
    return this.api
      .get<PaginatedResult<Task>>(`projects/${projectId}/tasks`, {
        page: query.page,
        limit: query.limit,
        search: query.search,
        status: query.status,
        priority: query.priority,
        assigneeId: query.assigneeId,
        overdue: query.overdue,
        sortBy: query.sortBy,
        order: query.order,
      })
      .pipe(map((response) => this.requireData(response.data)));
  }

  create(projectId: string, data: TaskInput): Observable<Task> {
    return this.api
      .post<Task, TaskInput>(`projects/${projectId}/tasks`, data)
      .pipe(map((response) => this.requireData(response.data)));
  }

  // ── Individual tasks ───────────────────────────────────────────────────────

  update(projectId: string, taskId: string, data: Partial<TaskInput>): Observable<Task> {
    return this.api
      .patch<Task, Partial<TaskInput>>(`projects/${projectId}/tasks/${taskId}`, data)
      .pipe(map((response) => this.requireData(response.data)));
  }

  remove(projectId: string, taskId: string): Observable<{ id: string }> {
    return this.api
      .delete<{ id: string }>(`projects/${projectId}/tasks/${taskId}`)
      .pipe(map((response) => this.requireData(response.data)));
  }

  statusAudit(projectId: string, taskId: string): Observable<TaskStatusAudit[]> {
    return this.api
      .get<TaskStatusAudit[]>(`projects/${projectId}/tasks/${taskId}/status-audit`)
      .pipe(map((response) => this.requireData(response.data)));
  }

  private requireData<T>(data: T | null): T {
    if (data === null) throw new Error('The server returned an empty task response');
    return data;
  }
}
