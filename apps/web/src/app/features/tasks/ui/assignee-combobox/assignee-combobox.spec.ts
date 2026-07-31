import { TestBed } from '@angular/core/testing';
import { ProjectMember } from '../../../projects/models/project';
import { AssigneeCombobox } from './assignee-combobox';

describe('AssigneeCombobox', () => {
  const members: ProjectMember[] = [
    {
      user: {
        id: 'mona-id',
        name: 'Mona Hassan',
        email: 'mona@example.com',
        createdAt: '2026-07-31T08:00:00.000Z',
      },
      role: 'ADMIN',
      joinedAt: '2026-07-31T09:00:00.000Z',
    },
    {
      user: {
        id: 'omar-id',
        name: 'Omar Ali',
        email: 'omar@company.com',
        createdAt: '2026-07-31T08:00:00.000Z',
      },
      role: 'MEMBER',
      joinedAt: '2026-07-31T09:00:00.000Z',
    },
  ];

  it('searches the open dropdown by name and email', async () => {
    await TestBed.configureTestingModule({ imports: [AssigneeCombobox] }).compileComponents();
    const fixture = TestBed.createComponent(AssigneeCombobox);
    fixture.componentRef.setInput('members', members);
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    const search = fixture.nativeElement.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'company.com';
    search.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Omar Ali');
    expect(text).toContain('omar@company.com');
    expect(text).not.toContain('mona@example.com');
  });
});
