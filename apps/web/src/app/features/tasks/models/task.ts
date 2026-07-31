import { AuthUser } from '../../../core/auth/auth.models';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type TaskSortBy = 'title' | 'createdAt' | 'updatedAt' | 'dueDate' | 'priority';
export type SortOrder = 'asc' | 'desc';

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  projectId: string;
  creator: AuthUser;
  assignee: AuthUser | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskInput {
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate?: string | null;
  assigneeId?: string | null;
}

export interface TaskStatusAudit {
  id: string;
  fromStatus: TaskStatus;
  toStatus: TaskStatus;
  changedBy: AuthUser;
  createdAt: string;
}

export interface TaskQuery {
  page: number;
  limit: number;
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  overdue?: boolean;
  sortBy: TaskSortBy;
  order: SortOrder;
}
