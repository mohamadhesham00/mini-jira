import { HttpException } from '@nestjs/common';
import { Prisma, ProjectRole } from '@prisma/client';
import { PrismaService } from '../common/database/prisma.service';
import { ProjectSortBy, SortOrder } from './dto/list-projects.dto';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  const projectFindFirst = jest.fn();
  const projectFindMany = jest.fn();
  const projectFindUniqueOrThrow = jest.fn();
  const projectCreate = jest.fn();
  const projectUpdate = jest.fn();
  const projectDelete = jest.fn();
  const projectCount = jest.fn();
  const membershipCreate = jest.fn();
  const membershipFindUnique = jest.fn();
  const membershipFindMany = jest.fn();
  const membershipUpdate = jest.fn();
  const membershipDelete = jest.fn();
  const userFindUnique = jest.fn();
  const transaction = jest.fn();
  const prisma = {
    project: {
      findFirst: projectFindFirst,
      findMany: projectFindMany,
      findUniqueOrThrow: projectFindUniqueOrThrow,
      create: projectCreate,
      update: projectUpdate,
      delete: projectDelete,
      count: projectCount,
    },
    projectMembership: {
      create: membershipCreate,
      findUnique: membershipFindUnique,
      findMany: membershipFindMany,
      update: membershipUpdate,
      delete: membershipDelete,
    },
    user: {
      findUnique: userFindUnique,
    },
    $transaction: transaction,
  } as unknown as PrismaService;
  const service = new ProjectsService(prisma);
  const owner = {
    id: 'owner-id',
    name: 'Project Owner',
    email: 'owner@example.com',
    createdAt: new Date('2026-07-31T08:00:00.000Z'),
  };
  const project = {
    id: 'project-id',
    name: 'Website redesign',
    description: 'Ship the new website',
    ownerId: owner.id,
    owner,
    memberships: [{ role: ProjectRole.ADMIN }],
    _count: { memberships: 1 },
    createdAt: new Date('2026-07-31T09:00:00.000Z'),
    updatedAt: new Date('2026-07-31T09:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('creates a project and makes its creator an admin atomically', async () => {
    const transactionClient = {
      project: {
        create: projectCreate,
        findUniqueOrThrow: projectFindUniqueOrThrow,
      },
      projectMembership: { create: membershipCreate },
    };
    transaction.mockImplementation((operation: unknown) => {
      type TransactionCallback = (
        client: typeof transactionClient,
      ) => Promise<unknown>;
      return typeof operation === 'function'
        ? (operation as TransactionCallback)(transactionClient)
        : Promise.all(operation as Promise<unknown>[]);
    });
    projectCreate.mockResolvedValue(project);
    membershipCreate.mockResolvedValue({
      projectId: project.id,
      userId: owner.id,
      role: ProjectRole.ADMIN,
    });
    projectFindUniqueOrThrow.mockResolvedValue(project);

    await expect(
      service.create(owner.id, {
        name: project.name,
        description: project.description,
      }),
    ).resolves.toMatchObject({
      id: project.id,
      role: ProjectRole.ADMIN,
      memberCount: 1,
    });
    expect(membershipCreate).toHaveBeenCalledWith({
      data: {
        projectId: project.id,
        userId: owner.id,
        role: ProjectRole.ADMIN,
      },
    });
  });

  it('returns only paginated projects the user belongs to', async () => {
    projectFindMany.mockResolvedValue([project]);
    projectCount.mockResolvedValue(1);
    transaction.mockImplementation((operations: Promise<unknown>[]) =>
      Promise.all(operations),
    );

    await expect(
      service.findAll(owner.id, {
        page: 1,
        limit: 20,
        search: 'website',
        sortBy: ProjectSortBy.UPDATED_AT,
        order: SortOrder.DESC,
      }),
    ).resolves.toMatchObject({
      data: [{ id: project.id, role: ProjectRole.ADMIN }],
      total: 1,
      page: 1,
      totalPages: 1,
    });
    const [findManyArguments] = projectFindMany.mock.calls[0] as [
      Prisma.ProjectFindManyArgs,
    ];
    expect(findManyArguments.where).toMatchObject({
      memberships: { some: { userId: owner.id } },
    });
    expect(findManyArguments.skip).toBe(0);
    expect(findManyArguments.take).toBe(20);
  });

  it('hides projects from users who are not members', async () => {
    projectFindFirst.mockResolvedValue(null);

    await expect(
      service.findOne(project.id, 'outsider-id'),
    ).rejects.toMatchObject({
      status: 404,
      response: {
        error: { code: 'PROJECT_NOT_FOUND' },
      },
    } satisfies Partial<HttpException>);
  });

  it('prevents regular members from changing a project', async () => {
    projectFindFirst.mockResolvedValue({
      ...project,
      memberships: [{ role: ProjectRole.MEMBER }],
    });

    await expect(
      service.update(project.id, 'member-id', { name: 'Changed name' }),
    ).rejects.toMatchObject({
      status: 403,
      response: {
        error: { code: 'PROJECT_ADMIN_REQUIRED' },
      },
    } satisfies Partial<HttpException>);
    expect(projectUpdate).not.toHaveBeenCalled();
  });

  it('adds an existing account as a project member', async () => {
    const member = {
      id: 'member-id',
      name: 'Team Member',
      email: 'member@example.com',
      createdAt: owner.createdAt,
    };
    projectFindFirst.mockResolvedValue(project);
    userFindUnique.mockResolvedValue(member);
    membershipFindUnique.mockResolvedValue(null);
    membershipCreate.mockResolvedValue({
      projectId: project.id,
      userId: member.id,
      role: ProjectRole.MEMBER,
      createdAt: project.createdAt,
    });

    await expect(
      service.addMember(project.id, owner.id, {
        email: member.email,
        role: ProjectRole.MEMBER,
      }),
    ).resolves.toEqual({
      user: member,
      role: ProjectRole.MEMBER,
      joinedAt: project.createdAt,
    });
  });

  it('does not allow changing the project owner role', async () => {
    projectFindFirst.mockResolvedValue(project);

    await expect(
      service.updateMemberRole(
        project.id,
        owner.id,
        owner.id,
        ProjectRole.MEMBER,
      ),
    ).rejects.toMatchObject({
      status: 409,
      response: {
        error: { code: 'PROJECT_OWNER_ROLE_LOCKED' },
      },
    } satisfies Partial<HttpException>);
    expect(membershipUpdate).not.toHaveBeenCalled();
  });

  it('requires users to leave instead of removing themselves', async () => {
    projectFindFirst.mockResolvedValue({
      ...project,
      memberships: [{ role: ProjectRole.ADMIN }],
    });

    await expect(
      service.removeMember(project.id, 'admin-id', 'admin-id'),
    ).rejects.toMatchObject({
      status: 409,
      response: {
        error: { code: 'PROJECT_SELF_REMOVAL_NOT_ALLOWED' },
      },
    } satisfies Partial<HttpException>);
    expect(membershipDelete).not.toHaveBeenCalled();
  });

  it('prevents a non-owner admin from removing another admin', async () => {
    projectFindFirst.mockResolvedValue({
      ...project,
      memberships: [{ role: ProjectRole.ADMIN }],
    });
    membershipFindUnique.mockResolvedValue({
      projectId: project.id,
      userId: 'other-admin-id',
      role: ProjectRole.ADMIN,
    });

    await expect(
      service.removeMember(project.id, 'admin-id', 'other-admin-id'),
    ).rejects.toMatchObject({
      status: 403,
      response: {
        error: { code: 'PROJECT_OWNER_REQUIRED' },
      },
    } satisfies Partial<HttpException>);
    expect(membershipDelete).not.toHaveBeenCalled();
  });

  it('prevents a non-owner admin from adding another admin', async () => {
    projectFindFirst.mockResolvedValue({
      ...project,
      memberships: [{ role: ProjectRole.ADMIN }],
    });

    await expect(
      service.addMember(project.id, 'admin-id', {
        email: 'new-admin@example.com',
        role: ProjectRole.ADMIN,
      }),
    ).rejects.toMatchObject({
      status: 403,
      response: {
        error: { code: 'PROJECT_OWNER_REQUIRED' },
      },
    } satisfies Partial<HttpException>);
    expect(userFindUnique).not.toHaveBeenCalled();
  });

  it('allows a non-owner member to leave the project', async () => {
    projectFindFirst.mockResolvedValue({
      ...project,
      memberships: [{ role: ProjectRole.MEMBER }],
    });
    membershipDelete.mockResolvedValue({});

    await expect(
      service.leaveProject(project.id, 'member-id'),
    ).resolves.toEqual({ projectId: project.id });
    expect(membershipDelete).toHaveBeenCalledWith({
      where: {
        projectId_userId: { projectId: project.id, userId: 'member-id' },
      },
    });
  });

  it('prevents the project owner from leaving', async () => {
    projectFindFirst.mockResolvedValue(project);

    await expect(
      service.leaveProject(project.id, owner.id),
    ).rejects.toMatchObject({
      status: 409,
      response: {
        error: { code: 'PROJECT_OWNER_REQUIRED' },
      },
    } satisfies Partial<HttpException>);
  });
});
