import { PrismaClient, ProjectRole, TaskPriority, TaskStatus } from '@prisma/client';
import { BcryptPasswordHasher } from '../src/common/security/bcrypt-password-hasher.service';

const prisma = new PrismaClient();
const passwordHasher = new BcryptPasswordHasher();

// Stable IDs make the seed safe to run repeatedly in local development and in
// Docker without producing duplicate demo projects or tasks.
const ids = {
  admin: '10000000-0000-4000-8000-000000000001',
  member: '10000000-0000-4000-8000-000000000002',
  project: '20000000-0000-4000-8000-000000000001',
  todo: '30000000-0000-4000-8000-000000000001',
  progress: '30000000-0000-4000-8000-000000000002',
  done: '30000000-0000-4000-8000-000000000003',
} as const;

async function seed(): Promise<void> {
  const passwordHash = await passwordHasher.hash('Demo123!');

  await prisma.$transaction(async (transaction) => {
    await transaction.user.upsert({
      where: { id: ids.admin },
      update: { name: 'Demo Admin', email: 'admin@minijira.dev', passwordHash },
      create: {
        id: ids.admin,
        name: 'Demo Admin',
        email: 'admin@minijira.dev',
        passwordHash,
      },
    });
    await transaction.user.upsert({
      where: { id: ids.member },
      update: { name: 'Demo Member', email: 'member@minijira.dev', passwordHash },
      create: {
        id: ids.member,
        name: 'Demo Member',
        email: 'member@minijira.dev',
        passwordHash,
      },
    });

    await transaction.project.upsert({
      where: { id: ids.project },
      update: {
        name: 'Product Launch',
        description: 'A ready-to-explore project demonstrating the complete workflow.',
      },
      create: {
        id: ids.project,
        name: 'Product Launch',
        description: 'A ready-to-explore project demonstrating the complete workflow.',
        ownerId: ids.admin,
      },
    });
    await transaction.projectMembership.upsert({
      where: { projectId_userId: { projectId: ids.project, userId: ids.admin } },
      update: { role: ProjectRole.ADMIN },
      create: { projectId: ids.project, userId: ids.admin, role: ProjectRole.ADMIN },
    });
    await transaction.projectMembership.upsert({
      where: { projectId_userId: { projectId: ids.project, userId: ids.member } },
      update: { role: ProjectRole.MEMBER },
      create: { projectId: ids.project, userId: ids.member, role: ProjectRole.MEMBER },
    });

    const tasks = [
      {
        id: ids.todo,
        title: 'Finalize launch checklist',
        description: 'Confirm owners and acceptance criteria for every launch item.',
        status: TaskStatus.TODO,
        priority: TaskPriority.HIGH,
        assigneeId: ids.admin,
      },
      {
        id: ids.progress,
        title: 'Prepare release announcement',
        description: 'Draft the customer-facing announcement and internal FAQ.',
        status: TaskStatus.IN_PROGRESS,
        priority: TaskPriority.MEDIUM,
        assigneeId: ids.member,
      },
      {
        id: ids.done,
        title: 'Create project workspace',
        description: 'Set up the shared project space and invite the delivery team.',
        status: TaskStatus.DONE,
        priority: TaskPriority.LOW,
        assigneeId: ids.member,
      },
    ];

    for (const task of tasks) {
      await transaction.task.upsert({
        where: { id: task.id },
        update: task,
        create: { ...task, projectId: ids.project, creatorId: ids.admin },
      });
    }
  });
}

seed()
  .then(() => console.log('Demo data is ready.'))
  .catch((error: unknown) => {
    console.error('Unable to seed demo data.', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
