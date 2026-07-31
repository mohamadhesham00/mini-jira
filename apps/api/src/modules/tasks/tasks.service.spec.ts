import { HttpException } from '@nestjs/common';
import { Prisma, ProjectRole, TaskPriority, TaskStatus } from '@prisma/client';
import { PrismaService } from '../common/database/prisma.service';
import { SortOrder, TaskSortBy } from './dto/list-tasks.dto';
import { TasksService } from './tasks.service';

describe('TasksService', () => {
  const membershipFindUnique = jest.fn();
  const taskCreate = jest.fn();
  const taskFindMany = jest.fn();
  const taskFindFirst = jest.fn();
  const taskUpdate = jest.fn();
  const taskDelete = jest.fn();
  const taskCount = jest.fn();
  const statusAuditCreate = jest.fn();
  const statusAuditFindMany = jest.fn();
  const transaction = jest.fn();
  const prisma = {
    projectMembership: { findUnique: membershipFindUnique },
    task: {
      create: taskCreate,
      findMany: taskFindMany,
      findFirst: taskFindFirst,
      update: taskUpdate,
      delete: taskDelete,
      count: taskCount,
    },
    taskStatusAudit: {
      create: statusAuditCreate,
      findMany: statusAuditFindMany,
    },
    $transaction: transaction,
  } as unknown as PrismaService;
  const service = new TasksService(prisma);
  const creator = {
    id: 'creator-id',
    name: 'Task Creator',
    email: 'creator@example.com',
    createdAt: new Date('2026-07-31T08:00:00.000Z'),
  };
  const assignee = {
    id: 'assignee-id',
    name: 'Task Assignee',
    email: 'assignee@example.com',
    createdAt: creator.createdAt,
  };
  const task = {
    id: 'task-id',
    title: 'Build the task board',
    description: 'Create the first task workflow',
    status: TaskStatus.TODO,
    priority: TaskPriority.HIGH,
    dueDate: new Date('2026-08-10T12:00:00.000Z'),
    projectId: 'project-id',
    creatorId: creator.id,
    creator,
    assigneeId: assignee.id,
    assignee,
    createdAt: new Date('2026-07-31T10:00:00.000Z'),
    updatedAt: new Date('2026-07-31T10:00:00.000Z'),
  };
  const membership = {
    projectId: task.projectId,
    userId: creator.id,
    role: ProjectRole.MEMBER,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a task for a project member with a project-member assignee', async () => {
    membershipFindUnique
      .mockResolvedValueOnce(membership)
      .mockResolvedValueOnce({
        ...membership,
        userId: assignee.id,
      });
    taskCreate.mockResolvedValue(task);

    await expect(
      service.create(task.projectId, creator.id, {
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate.toISOString(),
        assigneeId: assignee.id,
      }),
    ).resolves.toMatchObject({
      id: task.id,
      creator,
      assignee,
    });
    expect(taskCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          projectId: task.projectId,
          creatorId: creator.id,
          assigneeId: assignee.id,
        }) as object,
      }),
    );
  });

  it('rejects an assignee who is not a project member', async () => {
    membershipFindUnique
      .mockResolvedValueOnce(membership)
      .mockResolvedValueOnce(null);

    await expect(
      service.create(task.projectId, creator.id, {
        title: task.title,
        status: TaskStatus.TODO,
        priority: TaskPriority.MEDIUM,
        assigneeId: 'outside-user-id',
      }),
    ).rejects.toMatchObject({
      status: 422,
      response: { error: { code: 'ASSIGNEE_NOT_PROJECT_MEMBER' } },
    } satisfies Partial<HttpException>);
    expect(taskCreate).not.toHaveBeenCalled();
  });

  it('hides task lists from users outside the project', async () => {
    membershipFindUnique.mockResolvedValue(null);

    await expect(
      service.findAll(task.projectId, 'outsider-id', {
        page: 1,
        limit: 20,
        sortBy: TaskSortBy.UPDATED_AT,
        order: SortOrder.DESC,
      }),
    ).rejects.toMatchObject({
      status: 404,
      response: { error: { code: 'PROJECT_NOT_FOUND' } },
    } satisfies Partial<HttpException>);
  });

  it('filters and paginates project tasks', async () => {
    membershipFindUnique.mockResolvedValue(membership);
    taskFindMany.mockResolvedValue([task]);
    taskCount.mockResolvedValue(1);
    transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    );

    await expect(
      service.findAll(task.projectId, creator.id, {
        page: 2,
        limit: 10,
        search: 'board',
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH,
        assigneeId: assignee.id,
        sortBy: TaskSortBy.DUE_DATE,
        order: SortOrder.ASC,
      }),
    ).resolves.toMatchObject({
      data: [{ id: task.id }],
      total: 1,
      page: 2,
      limit: 10,
    });
    const [arguments_] = taskFindMany.mock.calls[0] as [
      Prisma.TaskFindManyArgs,
    ];
    expect(arguments_.where).toMatchObject({
      projectId: task.projectId,
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      assigneeId: assignee.id,
    });
    expect(arguments_.skip).toBe(10);
  });

  it('allows clearing the assignee and due date', async () => {
    membershipFindUnique.mockResolvedValue(membership);
    taskFindFirst.mockResolvedValue(task);
    taskUpdate.mockResolvedValue({
      ...task,
      assigneeId: null,
      assignee: null,
      dueDate: null,
    });
    transaction.mockImplementationOnce(
      (callback: (client: typeof prisma) => Promise<unknown>) =>
        callback(prisma),
    );

    await expect(
      service.update(task.projectId, task.id, creator.id, {
        assigneeId: null,
        dueDate: null,
      }),
    ).resolves.toMatchObject({ assignee: null, dueDate: null });
    expect(taskUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          assigneeId: null,
          dueDate: null,
        }) as object,
      }),
    );
  });

  it('records a status transition with the user who made it', async () => {
    membershipFindUnique.mockResolvedValue(membership);
    taskFindFirst.mockResolvedValue(task);
    taskUpdate.mockResolvedValue({ ...task, status: TaskStatus.IN_PROGRESS });
    statusAuditCreate.mockResolvedValue({});
    transaction.mockImplementationOnce(
      (callback: (client: typeof prisma) => Promise<unknown>) =>
        callback(prisma),
    );

    await service.update(task.projectId, task.id, creator.id, {
      status: TaskStatus.IN_PROGRESS,
    });

    expect(statusAuditCreate).toHaveBeenCalledWith({
      data: {
        taskId: task.id,
        changedById: creator.id,
        fromStatus: TaskStatus.TODO,
        toStatus: TaskStatus.IN_PROGRESS,
      },
    });
  });

  it('returns newest status changes to project members', async () => {
    membershipFindUnique.mockResolvedValue(membership);
    taskFindFirst.mockResolvedValue(task);
    statusAuditFindMany.mockResolvedValue([
      {
        id: 'audit-id',
        fromStatus: TaskStatus.TODO,
        toStatus: TaskStatus.DONE,
        changedBy: creator,
        createdAt: task.updatedAt,
      },
    ]);

    await expect(
      service.findStatusAudit(task.projectId, task.id, creator.id),
    ).resolves.toHaveLength(1);
    expect(statusAuditFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { taskId: task.id },
        orderBy: { createdAt: 'desc' },
      }),
    );
  });

  it('prevents a regular member from deleting another member task', async () => {
    membershipFindUnique.mockResolvedValue({
      ...membership,
      userId: 'member-id',
    });
    taskFindFirst.mockResolvedValue(task);

    await expect(
      service.remove(task.projectId, task.id, 'member-id'),
    ).rejects.toMatchObject({
      status: 403,
      response: { error: { code: 'TASK_DELETE_FORBIDDEN' } },
    } satisfies Partial<HttpException>);
    expect(taskDelete).not.toHaveBeenCalled();
  });

  it('allows the task creator to delete their task', async () => {
    membershipFindUnique.mockResolvedValue(membership);
    taskFindFirst.mockResolvedValue(task);
    taskDelete.mockResolvedValue(task);

    await expect(
      service.remove(task.projectId, task.id, creator.id),
    ).resolves.toEqual({ id: task.id });
    expect(taskDelete).toHaveBeenCalledWith({ where: { id: task.id } });
  });
});
