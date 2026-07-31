import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PageState } from '../../../../shared/ui/page-state/page-state';

@Component({
  selector: 'app-workspace-home',
  imports: [PageState],
  templateUrl: './workspace-home.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceHome {}
