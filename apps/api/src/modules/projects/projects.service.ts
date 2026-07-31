import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, ProjectRole } from '@prisma/client';
import { PaginatedResult } from '../../common/interfaces/paginated-result.interface';
import { ApiResponseUtil } from '../../common/utils/api-response.util';
import { PrismaService } from '../common/database/prisma.service';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsDto, ProjectSortBy } from './dto/list-projects.dto';
import {
  ProjectMemberResponseDto,
  ProjectResponseDto,
} from './dto/project-response.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

const ownerSelect = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
} as const;

// Loads only the requesting user's membership. Besides keeping the query small,
// this makes the first membership role the caller's project-scoped role.
const projectInclude = (userId: string) =>
  ({
    owner: { select: ownerSelect },
    memberships: {
      where: { userId },
      select: { role: true },
    },
    _count: { select: { memberships: true } },
  }) satisfies Prisma.ProjectInclude;

type ProjectWithAccess = Prisma.ProjectGetPayload<{
  include: ReturnType<typeof projectInclude>;
}>;

@Injectable()
export class ProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Project lifecycle ──────────────────────────────────────────────────────

  async create(
    ownerId: string,
    data: CreateProjectDto,
  ): Promise<ProjectResponseDto> {
    // The project and its owner membership must either both exist or both fail.
    const project = await this.prisma.$transaction(async (transaction) => {
      const createdProject = await transaction.project.create({
        data: {
          name: data.name,
          description: data.description || null,
          ownerId,
        },
      });

      await transaction.projectMembership.create({
        data: {
          projectId: createdProject.id,
          userId: ownerId,
          role: ProjectRole.ADMIN,
        },
      });

      return transaction.project.findUniqueOrThrow({
        where: { id: createdProject.id },
        include: projectInclude(ownerId),
      });
    });

    return this.toProjectResponse(project);
  }

  async findAll(
    userId: string,
    query: ListProjectsDto,
  ): Promise<PaginatedResult<ProjectResponseDto>> {
    // Membership is part of the database filter so inaccessible projects never
    // enter application memory or leak through search/count results.
    const where: Prisma.ProjectWhereInput = {
      memberships: { some: { userId } },
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search, mode: 'insensitive' } },
              {
                description: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };
    const orderBy: Prisma.ProjectOrderByWithRelationInput = {
      [query.sortBy ?? ProjectSortBy.UPDATED_AT]: query.order,
    };
    const skip = (query.page - 1) * query.limit;
    // Read the page and its total from the same database snapshot.
    const [projects, total] = await this.prisma.$transaction([
      this.prisma.project.findMany({
        where,
        include: projectInclude(userId),
        orderBy,
        skip,
        take: query.limit,
      }),
      this.prisma.project.count({ where }),
    ]);

    return {
      data: projects.map((project) => this.toProjectResponse(project)),
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.ceil(total / query.limit),
    };
  }

  async findOne(
    projectId: string,
    userId: string,
  ): Promise<ProjectResponseDto> {
    const project = await this.findAccessibleProject(projectId, userId);
    return this.toProjectResponse(project);
  }

  async update(
    projectId: string,
    userId: string,
    data: UpdateProjectDto,
  ): Promise<ProjectResponseDto> {
    await this.requireAdmin(projectId, userId);
    const project = await this.prisma.project.update({
      where: { id: projectId },
      data: {
        ...data,
        ...(data.description !== undefined
          ? { description: data.description || null }
          : {}),
      },
      include: projectInclude(userId),
    });

    return this.toProjectResponse(project);
  }

  async remove(projectId: string, userId: string): Promise<{ id: string }> {
    await this.requireAdmin(projectId, userId);
    await this.prisma.project.delete({ where: { id: projectId } });
    return { id: projectId };
  }

  // ── Membership management ─────────────────────────────────────────────────

  async findMembers(
    projectId: string,
    userId: string,
  ): Promise<ProjectMemberResponseDto[]> {
    await this.findAccessibleProject(projectId, userId);
    const memberships = await this.prisma.projectMembership.findMany({
      where: { projectId },
      select: {
        role: true,
        createdAt: true,
        user: { select: ownerSelect },
      },
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });

    return memberships.map((membership) => ({
      user: membership.user,
      role: membership.role,
      joinedAt: membership.createdAt,
    }));
  }

  async addMember(
    projectId: string,
    actingUserId: string,
    data: AddProjectMemberDto,
  ): Promise<ProjectMemberResponseDto> {
    const project = await this.requireAdmin(projectId, actingUserId);
    if (data.role === ProjectRole.ADMIN && actingUserId !== project.ownerId) {
      ApiResponseUtil.throwError(
        'Only the project owner can add an administrator',
        'PROJECT_OWNER_REQUIRED',
        HttpStatus.FORBIDDEN,
      );
    }
    const user = await this.prisma.user.findUnique({
      where: { email: data.email },
      select: ownerSelect,
    });
    if (!user) {
      ApiResponseUtil.throwError(
        'No account exists with this email',
        'USER_NOT_FOUND',
        HttpStatus.NOT_FOUND,
      );
    }

    const existingMembership = await this.prisma.projectMembership.findUnique({
      where: {
        projectId_userId: { projectId, userId: user.id },
      },
    });
    if (existingMembership) {
      ApiResponseUtil.throwError(
        'This user is already a project member',
        'PROJECT_MEMBER_EXISTS',
        HttpStatus.CONFLICT,
      );
    }

    const membership = await this.prisma.projectMembership.create({
      data: {
        projectId,
        userId: user.id,
        role: data.role,
      },
    });

    return {
      user,
      role: membership.role,
      joinedAt: membership.createdAt,
    };
  }

  async updateMemberRole(
    projectId: string,
    actingUserId: string,
    memberId: string,
    role: ProjectRole,
  ): Promise<ProjectMemberResponseDto> {
    const project = await this.requireAdmin(projectId, actingUserId);
    // Ownership is permanent. Transferring ownership, if added later, should be
    // a dedicated transaction rather than an ordinary role change.
    if (project.ownerId === memberId) {
      ApiResponseUtil.throwError(
        'The project owner must remain an admin',
        'PROJECT_OWNER_ROLE_LOCKED',
        HttpStatus.CONFLICT,
      );
    }
    if (actingUserId === memberId) {
      ApiResponseUtil.throwError(
        'Use the leave project action to remove yourself',
        'PROJECT_SELF_MANAGEMENT_NOT_ALLOWED',
        HttpStatus.CONFLICT,
      );
    }

    const membership = await this.findMembership(projectId, memberId);
    // Non-owner admins may manage members, but they cannot promote, demote, or
    // otherwise take control of another project administrator.
    if (
      actingUserId !== project.ownerId &&
      (membership.role === ProjectRole.ADMIN || role === ProjectRole.ADMIN)
    ) {
      ApiResponseUtil.throwError(
        'Only the project owner can manage administrator roles',
        'PROJECT_OWNER_REQUIRED',
        HttpStatus.FORBIDDEN,
      );
    }
    const updatedMembership = await this.prisma.projectMembership.update({
      where: { projectId_userId: { projectId, userId: memberId } },
      data: { role },
      select: {
        role: true,
        createdAt: true,
        user: { select: ownerSelect },
      },
    });

    return {
      user: updatedMembership.user,
      role: updatedMembership.role,
      joinedAt: membership.createdAt,
    };
  }

  async removeMember(
    projectId: string,
    actingUserId: string,
    memberId: string,
  ): Promise<{ userId: string }> {
    const project = await this.requireAdmin(projectId, actingUserId);
    if (actingUserId === memberId) {
      ApiResponseUtil.throwError(
        'Use the leave project action to remove yourself',
        'PROJECT_SELF_REMOVAL_NOT_ALLOWED',
        HttpStatus.CONFLICT,
      );
    }
    // Every project must retain the membership that represents its owner.
    if (project.ownerId === memberId) {
      ApiResponseUtil.throwError(
        'The project owner cannot be removed',
        'PROJECT_OWNER_REQUIRED',
        HttpStatus.CONFLICT,
      );
    }

    const membership = await this.findMembership(projectId, memberId);
    if (
      membership.role === ProjectRole.ADMIN &&
      actingUserId !== project.ownerId
    ) {
      ApiResponseUtil.throwError(
        'Only the project owner can remove an administrator',
        'PROJECT_OWNER_REQUIRED',
        HttpStatus.FORBIDDEN,
      );
    }
    await this.prisma.projectMembership.delete({
      where: { projectId_userId: { projectId, userId: memberId } },
    });
    return { userId: memberId };
  }

  async leaveProject(
    projectId: string,
    userId: string,
  ): Promise<{ projectId: string }> {
    const project = await this.findAccessibleProject(projectId, userId);
    if (project.ownerId === userId) {
      ApiResponseUtil.throwError(
        'The project owner cannot leave the project',
        'PROJECT_OWNER_REQUIRED',
        HttpStatus.CONFLICT,
      );
    }

    await this.prisma.projectMembership.delete({
      where: { projectId_userId: { projectId, userId } },
    });
    return { projectId };
  }

  // ── Authorization and mapping helpers ──────────────────────────────────────

  private async findAccessibleProject(
    projectId: string,
    userId: string,
  ): Promise<ProjectWithAccess> {
    const project = await this.prisma.project.findFirst({
      where: {
        id: projectId,
        memberships: { some: { userId } },
      },
      include: projectInclude(userId),
    });
    if (!project) {
      // Use one not-found response for missing and inaccessible projects so an
      // outsider cannot discover whether a private project ID exists.
      ApiResponseUtil.throwError(
        'Project not found',
        'PROJECT_NOT_FOUND',
        HttpStatus.NOT_FOUND,
      );
    }

    return project;
  }

  private async requireAdmin(projectId: string, userId: string) {
    const project = await this.findAccessibleProject(projectId, userId);
    if (project.memberships[0]?.role !== ProjectRole.ADMIN) {
      ApiResponseUtil.throwError(
        'Project administrator access is required',
        'PROJECT_ADMIN_REQUIRED',
        HttpStatus.FORBIDDEN,
      );
    }

    return project;
  }

  private async findMembership(projectId: string, userId: string) {
    const membership = await this.prisma.projectMembership.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!membership) {
      ApiResponseUtil.throwError(
        'Project member not found',
        'PROJECT_MEMBER_NOT_FOUND',
        HttpStatus.NOT_FOUND,
      );
    }

    return membership;
  }

  private toProjectResponse(project: ProjectWithAccess): ProjectResponseDto {
    // Prisma query shapes stay inside the service; controllers receive a stable,
    // password-free public contract tailored to the requesting user.
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      ownerId: project.ownerId,
      owner: project.owner,
      role: project.memberships[0].role,
      memberCount: project._count.memberships,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
  }
}
