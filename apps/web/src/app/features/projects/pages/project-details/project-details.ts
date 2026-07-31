import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../../../../core/auth/auth.service';
import { ApiClientError } from '../../../../core/http/api-client-error';
import { PageState } from '../../../../shared/ui/page-state/page-state';
import { ProjectsApi } from '../../data-access/projects-api';
import { Project, ProjectMember, ProjectRole } from '../../models/project';

@Component({
  selector: 'app-project-details',
  imports: [DatePipe, PageState, ReactiveFormsModule, RouterLink],
  templateUrl: './project-details.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProjectDetails implements OnInit {
  private readonly projectsApi = inject(ProjectsApi);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly project = signal<Project | null>(null);
  readonly members = signal<ProjectMember[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly deleting = signal(false);
  readonly editing = signal(false);
  readonly errorMessage = signal('');
  readonly actionError = signal('');
  readonly projectId = this.route.snapshot.paramMap.get('projectId') ?? '';
  readonly currentUser = this.auth.currentUser;
  readonly editForm = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2), Validators.maxLength(100)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(2000)],
    }),
  });
  readonly memberForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(254)],
    }),
    role: new FormControl<ProjectRole>('MEMBER', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.load();
  }

  // ── Project details ────────────────────────────────────────────────────────

  load(): void {
    this.loading.set(true);
    this.errorMessage.set('');
    forkJoin({
      project: this.projectsApi.get(this.projectId),
      members: this.projectsApi.listMembers(this.projectId),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ project, members }) => {
          this.project.set(project);
          this.members.set(members);
        },
        error: (error: unknown) => this.errorMessage.set(this.message(error)),
      });
  }

  startEditing(): void {
    const project = this.project();
    if (!project) return;
    this.editForm.reset({
      name: project.name,
      description: project.description ?? '',
    });
    this.actionError.set('');
    this.editing.set(true);
  }

  updateProject(): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.actionError.set('');
    this.projectsApi
      .update(this.projectId, this.editForm.getRawValue())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (project) => {
          this.project.set(project);
          this.editing.set(false);
        },
        error: (error: unknown) => this.actionError.set(this.message(error)),
      });
  }

  deleteProject(): void {
    const project = this.project();
    if (!project || !confirm(`Delete “${project.name}”? This cannot be undone.`)) return;

    this.deleting.set(true);
    this.projectsApi
      .remove(this.projectId)
      .pipe(finalize(() => this.deleting.set(false)))
      .subscribe({
        next: () => void this.router.navigateByUrl('/'),
        error: (error: unknown) => this.actionError.set(this.message(error)),
      });
  }

  // ── Membership management ─────────────────────────────────────────────────

  addMember(): void {
    if (this.memberForm.invalid) {
      this.memberForm.markAllAsTouched();
      return;
    }

    const { email, role } = this.memberForm.getRawValue();
    this.saving.set(true);
    this.actionError.set('');
    this.projectsApi
      .addMember(this.projectId, email, role)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (member) => {
          this.members.update((members) => [...members, member]);
          this.project.update((project) =>
            project ? { ...project, memberCount: project.memberCount + 1 } : project,
          );
          this.memberForm.reset({ email: '', role: 'MEMBER' });
        },
        error: (error: unknown) => this.actionError.set(this.message(error)),
      });
  }

  changeRole(member: ProjectMember, event: Event): void {
    if (!this.canManageRole(member)) return;
    const role = (event.target as HTMLSelectElement).value as ProjectRole;
    if (role === member.role) return;

    this.saving.set(true);
    this.actionError.set('');
    this.projectsApi
      .updateMemberRole(this.projectId, member.user.id, role)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (updatedMember) =>
          this.members.update((members) =>
            members.map((item) => (item.user.id === updatedMember.user.id ? updatedMember : item)),
          ),
        error: (error: unknown) => {
          (event.target as HTMLSelectElement).value = member.role;
          this.actionError.set(this.message(error));
        },
      });
  }

  removeMember(member: ProjectMember): void {
    if (!this.canRemoveMember(member)) return;
    if (!confirm(`Remove ${member.user.name} from this project?`)) return;

    this.saving.set(true);
    this.actionError.set('');
    this.projectsApi
      .removeMember(this.projectId, member.user.id)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.members.update((members) =>
            members.filter((item) => item.user.id !== member.user.id),
          );
          this.project.update((project) =>
            project ? { ...project, memberCount: project.memberCount - 1 } : project,
          );
        },
        error: (error: unknown) => this.actionError.set(this.message(error)),
      });
  }

  leaveProject(): void {
    const project = this.project();
    if (!project || project.ownerId === this.currentUser()?.id) return;
    if (!confirm(`Leave ${project.name}? You will lose access to this project.`)) return;

    this.saving.set(true);
    this.actionError.set('');
    this.projectsApi
      .leaveProject(this.projectId)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => void this.router.navigateByUrl('/'),
        error: (error: unknown) => this.actionError.set(this.message(error)),
      });
  }

  canManageRole(member: ProjectMember): boolean {
    const project = this.project();
    const userId = this.currentUser()?.id;
    if (!project || !userId || project.role !== 'ADMIN') return false;
    if (member.user.id === userId || member.user.id === project.ownerId) return false;

    return project.ownerId === userId || member.role !== 'ADMIN';
  }

  canPromoteToAdmin(): boolean {
    return this.project()?.ownerId === this.currentUser()?.id;
  }

  canRemoveMember(member: ProjectMember): boolean {
    const project = this.project();
    const userId = this.currentUser()?.id;
    if (!project || !userId || project.role !== 'ADMIN') return false;
    if (member.user.id === userId || member.user.id === project.ownerId) return false;

    return member.role !== 'ADMIN' || project.ownerId === userId;
  }

  private message(error: unknown): string {
    return error instanceof ApiClientError
      ? error.message
      : 'Something went wrong. Please try again.';
  }
}
