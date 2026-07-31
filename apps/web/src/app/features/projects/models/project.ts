import { AuthUser } from '../../../core/auth/auth.models';

export type ProjectRole = 'ADMIN' | 'MEMBER';
export type ProjectSortBy = 'name' | 'createdAt' | 'updatedAt';
export type SortOrder = 'asc' | 'desc';

export interface Project {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  owner: AuthUser;
  role: ProjectRole;
  memberCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  user: AuthUser;
  role: ProjectRole;
  joinedAt: string;
}

export interface ProjectInput {
  name: string;
  description?: string;
}

export interface ProjectQuery {
  page: number;
  limit: number;
  search?: string;
  sortBy: ProjectSortBy;
  order: SortOrder;
}
