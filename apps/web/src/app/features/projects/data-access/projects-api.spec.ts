import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { ApiResponse, PaginatedResult } from '../../../core/models/api-response';
import { Project } from '../models/project';
import { ProjectsApi } from './projects-api';

describe('ProjectsApi', () => {
  const project: Project = {
    id: 'project-id',
    name: 'Website launch',
    description: 'Ship the new website',
    ownerId: 'owner-id',
    owner: {
      id: 'owner-id',
      name: 'Project Owner',
      email: 'owner@example.com',
      createdAt: '2026-07-31T08:00:00.000Z',
    },
    role: 'ADMIN',
    memberCount: 1,
    createdAt: '2026-07-31T09:00:00.000Z',
    updatedAt: '2026-07-31T09:00:00.000Z',
  };
  const response = <T>(data: T): ApiResponse<T> => ({
    isSuccess: true,
    message: 'Success',
    data,
    error: null,
  });
  let apiClient: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    patch: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let projectsApi: ProjectsApi;

  beforeEach(() => {
    apiClient = {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: ApiClient, useValue: apiClient }],
    });
    projectsApi = TestBed.inject(ProjectsApi);
  });

  it('serializes project list filters and unwraps pagination', async () => {
    const result: PaginatedResult<Project> = {
      data: [project],
      total: 1,
      page: 1,
      limit: 9,
      totalPages: 1,
    };
    apiClient.get.mockReturnValue(of(response(result)));

    await expect(
      firstValueFrom(
        projectsApi.list({
          page: 1,
          limit: 9,
          search: 'website',
          sortBy: 'name',
          order: 'asc',
        }),
      ),
    ).resolves.toEqual(result);
    expect(apiClient.get).toHaveBeenCalledWith('projects', {
      page: 1,
      limit: 9,
      search: 'website',
      sortBy: 'name',
      order: 'asc',
    });
  });

  it('uses the nested membership route when adding a member', async () => {
    const member = {
      user: project.owner,
      role: 'MEMBER' as const,
      joinedAt: project.createdAt,
    };
    apiClient.post.mockReturnValue(of(response(member)));

    await expect(
      firstValueFrom(projectsApi.addMember(project.id, 'member@example.com', 'MEMBER')),
    ).resolves.toEqual(member);
    expect(apiClient.post).toHaveBeenCalledWith(`projects/${project.id}/members`, {
      email: 'member@example.com',
      role: 'MEMBER',
    });
  });

  it('uses the dedicated current-user route when leaving a project', async () => {
    const result = { projectId: project.id };
    apiClient.delete.mockReturnValue(of(response(result)));

    await expect(firstValueFrom(projectsApi.leaveProject(project.id))).resolves.toEqual(result);
    expect(apiClient.delete).toHaveBeenCalledWith(`projects/${project.id}/members/me`);
  });
});
