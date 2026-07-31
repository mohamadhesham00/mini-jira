import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProjectMember } from '../../../projects/models/project';

@Component({
  selector: 'app-assignee-combobox',
  imports: [FormsModule],
  templateUrl: './assignee-combobox.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssigneeCombobox {
  private readonly element = inject(ElementRef<HTMLElement>);

  readonly members = input.required<ProjectMember[]>();
  readonly value = input('');
  readonly placeholder = input('All assignees');
  readonly compact = input(false);
  readonly valueChange = output<string>();
  readonly isOpen = signal(false);
  readonly search = signal('');
  readonly selectedMember = computed(() =>
    this.members().find((member) => member.user.id === this.value()),
  );
  readonly filteredMembers = computed(() => {
    const term = this.search().trim().toLowerCase();
    if (!term) return this.members();

    // Members are already loaded with the board, so searching remains instant
    // and local instead of issuing a request for every typed character.
    return this.members().filter(
      ({ user }) =>
        user.name.toLowerCase().includes(term) || user.email.toLowerCase().includes(term),
    );
  });

  toggle(event: MouseEvent): void {
    event.stopPropagation();
    this.isOpen.update((open) => !open);
    if (this.isOpen()) this.search.set('');
  }

  select(userId: string): void {
    this.valueChange.emit(userId);
    this.isOpen.set(false);
    this.search.set('');
  }

  @HostListener('document:click', ['$event'])
  closeOnOutsideClick(event: MouseEvent): void {
    if (!this.element.nativeElement.contains(event.target as Node)) this.isOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    this.isOpen.set(false);
  }
}
