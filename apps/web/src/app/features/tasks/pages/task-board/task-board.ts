import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { ApiClientError } from '../../../../core/http/api-client-error';
import { ProjectsApi } from '../../../projects/data-access/projects-api';
import { Project, ProjectMember } from '../../../projects/models/project';
import { TasksApi } from '../../data-access/tasks-api';
import {
  SortOrder,
  Task,
  TaskInput,
  TaskPriority,
  TaskSortBy,
  TaskStatus,
  TaskStatusAudit,
} from '../../models/task';
import { AssigneeCombobox } from '../../ui/assignee-combobox/assignee-combobox';

interface BoardColumn {
  status: TaskStatus;
  title: string;
  tasks: Task[];
}

@Component({
  selector: 'app-task-board',
  imports: [AssigneeCombobox, DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './task-board.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TaskBoard implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly projectsApi = inject(ProjectsApi);
  private readonly tasksApi = inject(TasksApi);
  private readonly auth = inject(AuthService);

  readonly projectId = this.route.snapshot.paramMap.get('projectId') ?? '';
  readonly currentUser = this.auth.currentUser;
  readonly project = signal<Project | null>(null);
  readonly members = signal<ProjectMember[]>([]);
  readonly tasks = signal<Task[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly errorMessage = signal('');
  readonly actionError = signal('');
  readonly successMessage = signal('');
  readonly showTaskForm = signal(false);
  readonly editingTask = signal<Task | null>(null);
  readonly auditTask = signal<Task | null>(null);
  readonly statusAudit = signal<TaskStatusAudit[]>([]);
  readonly auditLoading = signal(false);
  readonly total = signal(0);
  readonly filters = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    priority: new FormControl<TaskPriority | ''>('', { nonNullable: true }),
    assigneeId: new FormControl('', { nonNullable: true }),
    overdue: new FormControl(false, { nonNullable: true }),
    sort: new FormControl('updatedAt:desc', { nonNullable: true }),
  });
  readonly taskForm = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(200)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(5000)],
    }),
    status: new FormControl<TaskStatus>('TODO', { nonNullable: true }),
    priority: new FormControl<TaskPriority>('MEDIUM', { nonNullable: true }),
    dueDate: new FormControl('', { nonNullable: true }),
    assigneeId: new FormControl('', { nonNullable: true }),
  });
  readonly columns = computed<BoardColumn[]>(() => [
    // Columns are derived from the canonical task signal. A status update only
    // replaces one task, and Angular automatically moves it to the new column.
    {
      status: 'TODO',
      title: 'To do',
      tasks: this.tasks().filter((task) => task.status === 'TODO'),
    },
    {
      status: 'IN_PROGRESS',
      title: 'In progress',
      tasks: this.tasks().filter((task) => task.status === 'IN_PROGRESS'),
    },
    { status: 'DONE', title: 'Done', tasks: this.tasks().filter((task) => task.status === 'DONE') },
  ]);

  ngOnInit(): void {
    this.loadBoard();
  }

  // ── Board loading and filters ──────────────────────────────────────────────

  loadBoard(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    forkJoin({
      // Project permissions and member choices are required before tasks can be
      // rendered or assigned, so this context is loaded as one operation.
      project: this.projectsApi.get(this.projectId),
      members: this.projectsApi.listMembers(this.projectId),
    }).subscribe({
      next: ({ project, members }) => {
        this.project.set(project);
        this.members.set(members);
        this.loadTasks();
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.errorMessage.set(this.message(error));
      },
    });
  }

  loadTasks(): void {
    const { search, priority, assigneeId, overdue, sort } = this.filters.getRawValue();
    const [sortBy, order] = sort.split(':') as [TaskSortBy, SortOrder];
    this.loading.set(true);
    this.errorMessage.set('');
    this.tasksApi
      .list(this.projectId, {
        page: 1,
        // A board needs every visible column together. The API remains
        // paginated, while the UI intentionally caps one board view at 100.
        limit: 100,
        search: search.trim() || undefined,
        priority: priority || undefined,
        assigneeId: assigneeId || undefined,
        overdue: overdue || undefined,
        sortBy,
        order,
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.tasks.set(result.data);
          this.total.set(result.total);
        },
        error: (error: unknown) => this.errorMessage.set(this.message(error)),
      });
  }

  clearFilters(): void {
    this.filters.reset({
      search: '',
      priority: '',
      assigneeId: '',
      overdue: false,
      sort: 'updatedAt:desc',
    });
    this.loadTasks();
  }

  // ── Create and edit ────────────────────────────────────────────────────────

  openCreateForm(status: TaskStatus = 'TODO'): void {
    this.editingTask.set(null);
    this.actionError.set('');
    this.successMessage.set('');
    this.taskForm.reset({
      title: '',
      description: '',
      status,
      priority: 'MEDIUM',
      dueDate: '',
      assigneeId: '',
    });
    this.showTaskForm.set(true);
  }

  openEditForm(task: Task): void {
    this.editingTask.set(task);
    this.actionError.set('');
    this.successMessage.set('');
    this.taskForm.reset({
      title: task.title,
      description: task.description ?? '',
      status: task.status,
      priority: task.priority,
      dueDate: this.toLocalDateTime(task.dueDate),
      assigneeId: task.assignee?.id ?? '',
    });
    this.showTaskForm.set(true);
  }

  closeTaskForm(): void {
    if (!this.saving()) this.showTaskForm.set(false);
  }

  saveTask(): void {
    if (this.taskForm.invalid) {
      this.taskForm.markAllAsTouched();
      return;
    }

    const form = this.taskForm.getRawValue();
    // datetime-local has no timezone. Convert it to ISO before crossing the API
    // boundary so PostgreSQL stores an unambiguous instant.
    const data: TaskInput = {
      title: form.title,
      description: form.description,
      status: form.status,
      priority: form.priority,
      dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
      assigneeId: form.assigneeId || null,
    };
    const request = this.editingTask()
      ? this.tasksApi.update(this.projectId, this.editingTask()!.id, data)
      : this.tasksApi.create(this.projectId, data);

    this.saving.set(true);
    this.actionError.set('');
    this.successMessage.set('');
    const successMessage = this.editingTask() ? 'Task updated.' : 'Task created.';
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.showTaskForm.set(false);
        this.successMessage.set(successMessage);
        this.loadTasks();
      },
      error: (error: unknown) => this.actionError.set(this.message(error)),
    });
  }

  updateStatus(task: Task, event: Event): void {
    const status = (event.target as HTMLSelectElement).value as TaskStatus;
    if (status === task.status) return;
    this.saving.set(true);
    this.successMessage.set('');
    this.tasksApi
      .update(this.projectId, task.id, { status })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (updatedTask) => {
          this.tasks.update((tasks) =>
            tasks.map((item) => (item.id === updatedTask.id ? updatedTask : item)),
          );
          this.successMessage.set(`Moved to ${this.statusLabel(updatedTask.status)}.`);
        },
        error: (error: unknown) => {
          (event.target as HTMLSelectElement).value = task.status;
          this.actionError.set(this.message(error));
        },
      });
  }

  deleteTask(task: Task): void {
    if (!this.canDelete(task) || !confirm(`Delete ${task.title}?`)) return;
    this.saving.set(true);
    this.successMessage.set('');
    this.tasksApi
      .remove(this.projectId, task.id)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.tasks.update((tasks) => tasks.filter((item) => item.id !== task.id));
          this.total.update((total) => total - 1);
          this.successMessage.set('Task deleted.');
        },
        error: (error: unknown) => this.actionError.set(this.message(error)),
      });
  }

  openStatusAudit(task: Task): void {
    this.auditTask.set(task);
    this.statusAudit.set([]);
    this.auditLoading.set(true);
    this.actionError.set('');
    this.tasksApi
      .statusAudit(this.projectId, task.id)
      .pipe(finalize(() => this.auditLoading.set(false)))
      .subscribe({
        next: (audit) => this.statusAudit.set(audit),
        error: (error: unknown) => {
          this.auditTask.set(null);
          this.actionError.set(this.message(error));
        },
      });
  }

  closeStatusAudit(): void {
    this.auditTask.set(null);
  }

  statusLabel(status: TaskStatus): string {
    return status === 'IN_PROGRESS' ? 'In progress' : status === 'TODO' ? 'To do' : 'Done';
  }

  canDelete(task: Task): boolean {
    // This mirrors the backend authorization rule for presentation only. The
    // API still enforces it, so hiding the button is never the security boundary.
    return this.project()?.role === 'ADMIN' || task.creator.id === this.currentUser()?.id;
  }

  isOverdue(task: Task): boolean {
    return Boolean(task.dueDate && task.status !== 'DONE' && new Date(task.dueDate) < new Date());
  }

  private toLocalDateTime(value: string | null): string {
    if (!value) return '';
    // HTML datetime-local expects local wall-clock time rather than a UTC ISO
    // value, so compensate for the browser offset before formatting the input.
    const date = new Date(value);
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  }

  private message(error: unknown): string {
    return error instanceof ApiClientError
      ? error.message
      : 'Something went wrong. Please try again.';
  }
}
