import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, ProjectRole, TaskStatus } from '@prisma/client';
import { PaginatedResult } from '../../common/interfaces/paginated-result.interface';
import { ApiResponseUtil } from '../../common/utils/api-response.util';
import { PrismaService } from '../common/database/prisma.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksDto, TaskSortBy } from './dto/list-tasks.dto';
import { TaskResponseDto } from './dto/task-response.dto';
import { TaskStatusAuditResponseDto } from './dto/task-status-audit-response.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const;

// Keep password hashes and unrelated user relations out of every task query.
// Using one include shape also gives create/read/update a consistent response.
const taskInclude = {
  creator: { select: publicUserSelect },
  assignee: { select: publicUserSelect },
} satisfies Prisma.TaskInclude;

type TaskWithUsers = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Task lifecycle ─────────────────────────────────────────────────────────

  async create(
    projectId: string,
    creatorId: string,
    data: CreateTaskDto,
  ): Promise<TaskResponseDto> {
    // Access and assignment are checked separately: the creator must belong to
    // the project, and a supplied assignee must belong to that same project.
    await this.requireMembership(projectId, creatorId);
    await this.validateAssignee(projectId, data.assigneeId);

    const task = await this.prisma.task.create({
      data: {
        title: data.title,
        description: data.description || null,
        status: data.status,
        priority: data.priority,
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        projectId,
        creatorId,
        assigneeId: data.assigneeId || null,
      },
      include: taskInclude,
    });
    return this.toTaskResponse(task);
  }

  async findAll(
    projectId: string,
    userId: string,
    query: ListTasksDto,
  ): Promise<PaginatedResult<TaskResponseDto>> {
    // Check membership before building or executing any task query. Outsiders
    // receive the same not-found response whether or not the project exists.
    await this.requireMembership(projectId, userId);
    const where: Prisma.TaskWhereInput = {
      projectId,
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.priority ? { priority: query.priority } : {}),
      ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
      ...(query.creatorId ? { creatorId: query.creatorId } : {}),
      ...(query.overdue
        ? // Completed tasks are never treated as overdue, even when their due
          // date is in the past.
          { dueDate: { lt: new Date() }, status: { not: TaskStatus.DONE } }
        : {}),
    };
    const orderBy: Prisma.TaskOrderByWithRelationInput = {
      [query.sortBy ?? TaskSortBy.UPDATED_AT]: query.order,
    };
    // Fetch the requested page and its matching total in one transaction so
    // pagination metadata describes the same database state as the task list.
    const [tasks, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        include: taskInclude,
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data: tasks.map((task) => this.toTaskResponse(task)),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async findOne(
    projectId: string,
    taskId: string,
    userId: string,
  ): Promise<TaskResponseDto> {
    await this.requireMembership(projectId, userId);
    return this.toTaskResponse(await this.findTask(projectId, taskId));
  }

  async update(
    projectId: string,
    taskId: string,
    userId: string,
    data: UpdateTaskDto,
  ): Promise<TaskResponseDto> {
    await this.requireMembership(projectId, userId);
    const existingTask = await this.findTask(projectId, taskId);
    if (data.assigneeId !== undefined) {
      await this.validateAssignee(projectId, data.assigneeId);
    }

    // Explicit null values clear optional fields. Undefined values are omitted
    // so PATCH requests do not accidentally erase existing task data.
    const task = await this.prisma.$transaction(async (transaction) => {
      const updatedTask = await transaction.task.update({
        where: { id: taskId },
        data: {
          ...data,
          ...(data.description !== undefined
            ? { description: data.description || null }
            : {}),
          ...(data.dueDate !== undefined
            ? { dueDate: data.dueDate ? new Date(data.dueDate) : null }
            : {}),
          ...(data.assigneeId !== undefined
            ? { assigneeId: data.assigneeId || null }
            : {}),
        },
        include: taskInclude,
      });

      // Only real transitions are audited; editing another field while sending
      // the same status does not create misleading history entries.
      if (data.status && data.status !== existingTask.status) {
        await transaction.taskStatusAudit.create({
          data: {
            taskId,
            changedById: userId,
            fromStatus: existingTask.status,
            toStatus: data.status,
          },
        });
      }
      return updatedTask;
    });
    return this.toTaskResponse(task);
  }

  async findStatusAudit(
    projectId: string,
    taskId: string,
    userId: string,
  ): Promise<TaskStatusAuditResponseDto[]> {
    await this.requireMembership(projectId, userId);
    await this.findTask(projectId, taskId);
    return this.prisma.taskStatusAudit.findMany({
      where: { taskId },
      select: {
        id: true,
        fromStatus: true,
        toStatus: true,
        createdAt: true,
        changedBy: { select: publicUserSelect },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async remove(
    projectId: string,
    taskId: string,
    userId: string,
  ): Promise<{ id: string }> {
    const membership = await this.requireMembership(projectId, userId);
    const task = await this.findTask(projectId, taskId);
    // Members can collaborate on task content, but destructive access is kept
    // to project admins and the user who originally created the task.
    if (membership.role !== ProjectRole.ADMIN && task.creatorId !== userId) {
      ApiResponseUtil.throwError(
        'Only a project admin or the task creator can delete this task',
        'TASK_DELETE_FORBIDDEN',
        HttpStatus.FORBIDDEN,
      );
    }

    await this.prisma.task.delete({ where: { id: taskId } });
    return { id: taskId };
  }

  // ── Authorization and validation helpers ───────────────────────────────────

  private async requireMembership(projectId: string, userId: string) {
    const membership = await this.prisma.projectMembership.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!membership) {
      // Do not reveal private project IDs through task endpoints.
      ApiResponseUtil.throwError(
        'Project not found',
        'PROJECT_NOT_FOUND',
        HttpStatus.NOT_FOUND,
      );
    }

    return membership;
  }

  private async validateAssignee(
    projectId: string,
    assigneeId?: string | null,
  ): Promise<void> {
    if (!assigneeId) return;
    // This application does not support assigning work to arbitrary accounts;
    // membership is the boundary for both visibility and task ownership.
    const membership = await this.prisma.projectMembership.findUnique({
      where: { projectId_userId: { projectId, userId: assigneeId } },
    });
    if (!membership) {
      ApiResponseUtil.throwError(
        'The assignee must be a member of this project',
        'ASSIGNEE_NOT_PROJECT_MEMBER',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
  }

  private async findTask(
    projectId: string,
    taskId: string,
  ): Promise<TaskWithUsers> {
    const task = await this.prisma.task.findFirst({
      where: { id: taskId, projectId },
      include: taskInclude,
    });
    if (!task) {
      ApiResponseUtil.throwError(
        'Task not found',
        'TASK_NOT_FOUND',
        HttpStatus.NOT_FOUND,
      );
    }

    return task;
  }

  private toTaskResponse(task: TaskWithUsers): TaskResponseDto {
    return {
      id: task.id,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      projectId: task.projectId,
      creator: task.creator,
      assignee: task.assignee,
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    };
  }
}
