import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PageState } from './page-state';

describe('PageState', () => {
  let fixture: ComponentFixture<PageState>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageState],
    }).compileComponents();

    fixture = TestBed.createComponent(PageState);
    fixture.componentRef.setInput('kind', 'empty');
    fixture.componentRef.setInput('title', 'No projects yet');
    fixture.componentRef.setInput('description', 'Create a project to organize your team work.');
    fixture.componentRef.setInput('actionLabel', 'Create project');
    fixture.detectChanges();
  });

  it('renders state content', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('h2')?.textContent).toContain('No projects yet');
    expect(element.querySelector('p')?.textContent).toContain('Create a project');
  });

  it('emits its action', () => {
    const action = vi.fn();
    fixture.componentInstance.action.subscribe(action);

    (fixture.nativeElement as HTMLElement).querySelector('button')?.click();

    expect(action).toHaveBeenCalledOnce();
  });
});
