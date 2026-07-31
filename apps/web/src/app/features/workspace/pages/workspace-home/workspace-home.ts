import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiClientError } from '../../../../core/http/api-client-error';
import { ProjectsApi } from '../../../projects/data-access/projects-api';
import { Project, ProjectSortBy, SortOrder } from '../../../projects/models/project';
import { PageState } from '../../../../shared/ui/page-state/page-state';

@Component({
  selector: 'app-workspace-home',
  imports: [PageState, ReactiveFormsModule, RouterLink],
  templateUrl: './workspace-home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceHome {
  private readonly projectsApi = inject(ProjectsApi);

  readonly projects = signal<Project[]>([]);
  readonly loading = signal(true);
  readonly submitting = signal(false);
  readonly errorMessage = signal('');
  readonly createError = signal('');
  readonly showCreateForm = signal(false);
  readonly page = signal(1);
  readonly totalPages = signal(0);
  readonly total = signal(0);
  readonly search = new FormControl('', { nonNullable: true });
  readonly sort = new FormControl('updatedAt:desc', { nonNullable: true });
  readonly createForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(2000)],
    }),
  });

  constructor() {
    this.loadProjects();
  }

  // ── Listing and filters ────────────────────────────────────────────────────

  loadProjects(page = this.page()): void {
    const [sortBy, order] = this.sort.value.split(':') as [ProjectSortBy, SortOrder];
    this.loading.set(true);
    this.errorMessage.set('');
    this.projectsApi
      .list({
        page,
        limit: 9,
        search: this.search.value.trim() || undefined,
        sortBy,
        order,
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (result) => {
          this.projects.set(result.data);
          this.page.set(result.page);
          this.total.set(result.total);
          this.totalPages.set(result.totalPages);
        },
        error: (error: unknown) => this.errorMessage.set(this.message(error)),
      });
  }

  applyFilters(): void {
    this.loadProjects(1);
  }

  clearSearch(): void {
    this.search.setValue('');
    this.loadProjects(1);
  }

  // ── Project creation ───────────────────────────────────────────────────────

  openCreateForm(): void {
    this.createForm.reset({ name: '', description: '' });
    this.createError.set('');
    this.showCreateForm.set(true);
  }

  closeCreateForm(): void {
    if (!this.submitting()) {
      this.showCreateForm.set(false);
    }
  }

  createProject(): void {
    if (this.createForm.invalid) {
      this.createForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.createError.set('');
    this.projectsApi
      .create(this.createForm.getRawValue())
      .pipe(finalize(() => this.submitting.set(false)))
      .subscribe({
        next: () => {
          this.showCreateForm.set(false);
          this.loadProjects(1);
        },
        error: (error: unknown) => this.createError.set(this.message(error)),
      });
  }

  private message(error: unknown): string {
    return error instanceof ApiClientError
      ? error.message
      : 'Something went wrong. Please try again.';
  }
}
