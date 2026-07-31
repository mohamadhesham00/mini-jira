import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { ApiClient } from '../../../core/http/api-client';
import { ApiResponse, PaginatedResult } from '../../../core/models/api-response';
import { Task } from '../models/task';
import { TasksApi } from './tasks-api';

describe('TasksApi', () => {
  const task: Task = {
    id: 'task-id',
    title: 'Build the task board',
    description: 'Create the board interface',
    status: 'TODO',
    priority: 'HIGH',
    dueDate: '2026-08-10T12:00:00.000Z',
    projectId: 'project-id',
    creator: {
      id: 'creator-id',
      name: 'Task Creator',
      email: 'creator@example.com',
      createdAt: '2026-07-31T08:00:00.000Z',
    },
    assignee: null,
    createdAt: '2026-07-31T10:00:00.000Z',
    updatedAt: '2026-07-31T10:00:00.000Z',
  };
  const response = <T>(data: T): ApiResponse<T> => ({
    isSuccess: true,
    message: 'Success',
    data,
    error: null,
  });
  let client: {
    get: ReturnType<typeof vi.fn>;
    post: ReturnType<typeof vi.fn>;
    patch: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  };
  let tasksApi: TasksApi;

  beforeEach(() => {
    client = {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [{ provide: ApiClient, useValue: client }],
    });
    tasksApi = TestBed.inject(TasksApi);
  });

  it('serializes board filters and unwraps paginated tasks', async () => {
    const result: PaginatedResult<Task> = {
      data: [task],
      total: 1,
      page: 1,
      limit: 100,
      totalPages: 1,
    };
    client.get.mockReturnValue(of(response(result)));

    await expect(
      firstValueFrom(
        tasksApi.list(task.projectId, {
          page: 1,
          limit: 100,
          search: 'board',
          priority: 'HIGH',
          overdue: true,
          sortBy: 'dueDate',
          order: 'asc',
        }),
      ),
    ).resolves.toEqual(result);
    expect(client.get).toHaveBeenCalledWith(`projects/${task.projectId}/tasks`, {
      page: 1,
      limit: 100,
      search: 'board',
      status: undefined,
      priority: 'HIGH',
      assigneeId: undefined,
      overdue: true,
      sortBy: 'dueDate',
      order: 'asc',
    });
  });

  it('updates one task through its nested project route', async () => {
    const updatedTask = { ...task, status: 'DONE' as const };
    client.patch.mockReturnValue(of(response(updatedTask)));

    await expect(
      firstValueFrom(tasksApi.update(task.projectId, task.id, { status: 'DONE' })),
    ).resolves.toEqual(updatedTask);
    expect(client.patch).toHaveBeenCalledWith(`projects/${task.projectId}/tasks/${task.id}`, {
      status: 'DONE',
    });
  });

  it('deletes one task through its nested project route', async () => {
    client.delete.mockReturnValue(of(response({ id: task.id })));

    await expect(firstValueFrom(tasksApi.remove(task.projectId, task.id))).resolves.toEqual({
      id: task.id,
    });
  });
});
