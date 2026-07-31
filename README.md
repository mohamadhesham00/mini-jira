# Mini Jira

A production-minded team task board built with NestJS, Angular, PostgreSQL, Prisma, and Tailwind CSS. Users have one account identity and receive a project-scoped role: a project creator becomes its owner and administrator, while the same person can be a regular member of another project.

## Features

- JWT registration and login with bcrypt password hashing
- Project CRUD and project-scoped Admin/Member authorization
- Member invitations by account email, role management, removal, and leave-project flow
- Task CRUD with status, priority, due date, creator, and assignee
- Board filtering, search, sorting, pagination-ready APIs, and overdue detection
- Searchable assignee combobox using member name or email
- Immutable audit history for task status changes
- Central validation, response envelopes, exception handling, and Prisma error mapping
- Swagger/OpenAPI documentation
- Responsive Angular interface with loading, empty, error, and success states
- Docker Compose stack with health checks, migrations, and demo seed data

## Architecture

```text
Browser
  └─ Angular 22 + Tailwind CSS
       └─ REST /api/v1
            └─ NestJS 11
                 ├─ Auth, Projects, Tasks
                 ├─ global validation/filter/interceptor
                 └─ Prisma ORM
                      └─ PostgreSQL 18
```

The repository is organized as a small monorepo:

- `apps/api` — NestJS REST API, Prisma schema/migrations, seed, and tests
- `apps/web` — Angular standalone application and component/service tests
- `compose.yaml` — PostgreSQL, API, and Nginx-served web application

The backend uses feature modules and keeps database models inside services. Controllers expose typed DTOs, guards enforce authentication, and project membership is the authorization boundary for project and task data.

## Fastest setup: Docker

Requirements: Docker Desktop with Docker Compose.

```bash
docker compose up --build
```

Then open:

- Application: <http://localhost:8080>
- Swagger UI: <http://localhost:8080/api/docs>
- OpenAPI JSON: <http://localhost:8080/api/docs/openapi.json>
- Health check: <http://localhost:8080/api/v1/health>

Compose waits for PostgreSQL, applies all migrations, loads the idempotent demo seed, starts the API, and then exposes Angular through Nginx. PostgreSQL is also available to host tools on port `5433`.

Stop the stack without deleting its database volume:

```bash
docker compose down
```

## Demo accounts

Both accounts use password `Demo123!`.

| Project role | Email |
| --- | --- |
| Owner/Admin | `admin@minijira.dev` |
| Member | `member@minijira.dev` |

The seed creates a **Product Launch** project with both users and representative tasks in all three statuses. It is safe to run repeatedly.

## Local development

Requirements:

- Node.js 24 (Angular 22 requires a current Node release)
- npm
- Docker Desktop, or a PostgreSQL instance

Start only PostgreSQL:

```bash
docker compose up -d postgres
```

### Backend

```bash
cd apps/api
npm install
```

Create `apps/api/.env` from `.env.example`, then replace the JWT placeholder with a long local secret.

```env
NODE_ENV=development
PORT=3000
CORS_ORIGINS=http://localhost:4200
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/mini_jira?schema=public
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=1d
```

Prepare and start the API:

```bash
npm run prisma:generate
npm run prisma:migrate:deploy
npm run prisma:seed
npm run start:dev
```

The local API runs at <http://localhost:3000/api/v1> and Swagger at <http://localhost:3000/api/docs>.

### Frontend

In another terminal:

```bash
cd apps/web
npm install
npm start
```

Open <http://localhost:4200>. The development environment sends requests to `http://localhost:3000/api/v1`; the production build uses the same-origin `/api/v1` proxy configured in Nginx.

## Environment variables

| Variable | Purpose | Example |
| --- | --- | --- |
| `NODE_ENV` | Runtime environment | `development` |
| `PORT` | NestJS port | `3000` |
| `CORS_ORIGINS` | Comma-separated allowed web origins | `http://localhost:4200` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5433/mini_jira?schema=public` |
| `JWT_SECRET` | JWT signing key; must be replaced outside local development | long random value |
| `JWT_EXPIRES_IN` | Access-token lifetime | `1d` |

No real secrets are committed. The credentials inside `compose.yaml` are local-development defaults and must be supplied through a secret manager for a public deployment.

## Authorization rules

- Every registered account is the same user type globally.
- Creating a project makes that user its permanent owner and an Admin member.
- Admins can edit projects and manage regular members.
- Only the owner can add, promote, demote, or remove another Admin.
- Users cannot remove themselves through member management; non-owners use **Leave project**.
- The owner cannot leave or be removed.
- Only project members can view or modify its tasks.
- A task can only be assigned to a member of its project.
- Project Admins and task creators can delete tasks.

## API overview

All application endpoints use the `/api/v1` prefix. Protected endpoints require `Authorization: Bearer <token>`.

| Area | Routes |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Projects | CRUD `/projects`, membership routes under `/projects/:projectId/members` |
| Tasks | CRUD `/projects/:projectId/tasks` |
| Audit | `GET /projects/:projectId/tasks/:taskId/status-audit` |
| Health | `GET /health` |

List endpoints validate pagination, sorting, search, and filters. Successful and failed requests use one stable response envelope; Swagger contains the complete request and response models.

## Database and migrations

Prisma schema: `apps/api/prisma/schema.prisma`

```bash
# Create a migration while developing a schema change
npm run prisma:migrate:dev -- --name describe_change

# Apply committed migrations in CI/production
npm run prisma:migrate:deploy

# Reload predictable demo data
npm run prisma:seed
```

The current migrations create users, project memberships, tasks, and task-status audit entries. Foreign keys and delete behavior preserve ownership and creator history while safely clearing optional assignees.

## Tests and quality checks

Backend:

```bash
cd apps/api
npm run format
npm run lint
npm run build
npm test -- --runInBand
npm run test:e2e
npm audit --omit=dev
```

Frontend:

```bash
cd apps/web
npx prettier --check "src/**/*.{ts,html,css}"
npm run build
npm test -- --watch=false
npm audit --omit=dev
```

The backend unit suite covers authentication, hashing, middleware, response handling, project permissions, task behavior, filtering, and audit creation. The e2e suite checks the running NestJS health contract. Angular tests cover guards, interceptors, API clients, shared states, and the searchable assignee control.

## Design notes

- Project roles are scoped to each project instead of being global user roles, matching how a person can own one project and participate normally in another.
- Password hashing is behind a `PasswordHasher` injection token, so bcrypt can be replaced without changing authentication business logic.
- Status audit rows are created in the same transaction as task transitions and are not written when the status did not actually change.
- Task boards request up to 100 matching tasks so all three columns remain coherent; the API itself retains pagination for other clients.
- Real-time WebSocket updates and public deployment were intentionally left out so the core submission remains complete, tested, and explainable.
