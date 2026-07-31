import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { PaginatedResult } from '../../../core/models/api-response';
import { Project, ProjectInput, ProjectMember, ProjectQuery, ProjectRole } from '../models/project';

@Injectable({ providedIn: 'root' })
export class ProjectsApi {
  private readonly api = inject(ApiClient);

  // ── Project lifecycle ──────────────────────────────────────────────────────

  list(query: ProjectQuery): Observable<PaginatedResult<Project>> {
    return this.api
      .get<PaginatedResult<Project>>('projects', {
        page: query.page,
        limit: query.limit,
        search: query.search,
        sortBy: query.sortBy,
        order: query.order,
      })
      .pipe(map((response) => this.requireData(response.data)));
  }

  get(projectId: string): Observable<Project> {
    return this.api
      .get<Project>(`projects/${projectId}`)
      .pipe(map((response) => this.requireData(response.data)));
  }

  create(data: ProjectInput): Observable<Project> {
    return this.api
      .post<Project, ProjectInput>('projects', data)
      .pipe(map((response) => this.requireData(response.data)));
  }

  update(projectId: string, data: ProjectInput): Observable<Project> {
    return this.api
      .patch<Project, ProjectInput>(`projects/${projectId}`, data)
      .pipe(map((response) => this.requireData(response.data)));
  }

  remove(projectId: string): Observable<{ id: string }> {
    return this.api
      .delete<{ id: string }>(`projects/${projectId}`)
      .pipe(map((response) => this.requireData(response.data)));
  }

  // ── Membership management ─────────────────────────────────────────────────

  listMembers(projectId: string): Observable<ProjectMember[]> {
    return this.api
      .get<ProjectMember[]>(`projects/${projectId}/members`)
      .pipe(map((response) => this.requireData(response.data)));
  }

  addMember(projectId: string, email: string, role: ProjectRole): Observable<ProjectMember> {
    return this.api
      .post<ProjectMember, { email: string; role: ProjectRole }>(`projects/${projectId}/members`, {
        email,
        role,
      })
      .pipe(map((response) => this.requireData(response.data)));
  }

  updateMemberRole(
    projectId: string,
    memberId: string,
    role: ProjectRole,
  ): Observable<ProjectMember> {
    return this.api
      .patch<ProjectMember, { role: ProjectRole }>(`projects/${projectId}/members/${memberId}`, {
        role,
      })
      .pipe(map((response) => this.requireData(response.data)));
  }

  removeMember(projectId: string, memberId: string): Observable<{ userId: string }> {
    return this.api
      .delete<{ userId: string }>(`projects/${projectId}/members/${memberId}`)
      .pipe(map((response) => this.requireData(response.data)));
  }

  leaveProject(projectId: string): Observable<{ projectId: string }> {
    return this.api
      .delete<{ projectId: string }>(`projects/${projectId}/members/me`)
      .pipe(map((response) => this.requireData(response.data)));
  }

  private requireData<T>(data: T | null): T {
    if (data === null) {
      throw new Error('The server returned an empty project response');
    }

    return data;
  }
}
