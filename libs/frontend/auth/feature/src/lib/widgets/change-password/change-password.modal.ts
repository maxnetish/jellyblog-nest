import { inject, Injectable, Injector } from '@angular/core';
import { TUI_BREAKPOINT, TuiDialogService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { ChangePasswordComponent } from './change-password.component';
import { defaultIfEmpty } from 'rxjs';
import { ChangePasswordOutput } from './change-password.model';

@Injectable({
  providedIn: 'root',
})
export class ChangePasswordModal {
  private readonly dialogService = inject(TuiDialogService);
  private readonly breakpoint = inject(TUI_BREAKPOINT);

  show({injector}: { injector?: Injector } = {}) {
    return this.dialogService.open<ChangePasswordOutput>(
      new PolymorpheusComponent(ChangePasswordComponent, injector), {
        size: 's',
        appearance: this.breakpoint() === 'mobile' ? 'fullscreen' : 'taiga',
        closable: this.breakpoint() !== 'mobile',
      },
    ).pipe(
      defaultIfEmpty({
        option: 'cancel',
      } as ChangePasswordOutput),
    );
  }
}