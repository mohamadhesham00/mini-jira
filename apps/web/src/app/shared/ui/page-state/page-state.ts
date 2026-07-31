import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type PageStateKind = 'loading' | 'empty' | 'error';

@Component({
  selector: 'app-page-state',
  templateUrl: './page-state.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageState {
  readonly kind = input.required<PageStateKind>();
  readonly title = input.required<string>();
  readonly description = input<string>();
  readonly actionLabel = input<string>();
  readonly action = output<void>();
}
