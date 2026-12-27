import { inject, Injectable, Injector } from '@angular/core';
import { TUI_BREAKPOINT, TuiDialogService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { defaultIfEmpty } from 'rxjs';
import { SelectFileFromStoreDialogComponent } from './select-file-from-store-dialog.component';
import { SelectFileFromStoreOutputs } from './select-file-from-store.model';

@Injectable({
  providedIn: 'root',
})
export class SelectFileFromStoreModal {
  private readonly tuiDialogService = inject(TuiDialogService);
  private readonly breakpoint = inject(TUI_BREAKPOINT);

  show({injector}: { injector?: Injector } = {}) {
    return this.tuiDialogService
      .open<SelectFileFromStoreOutputs>(
        new PolymorpheusComponent(SelectFileFromStoreDialogComponent, injector),
        {
          appearance: this.breakpoint() === 'mobile' ? 'fullscreen' : 'taiga',
          size: 'm',
          closable: this.breakpoint() !== 'mobile',
        },
      )
      .pipe(
        // dialog completes without emit if esc or click outside modal
        defaultIfEmpty({option: 'cancel', url: null}),
      );
  }
}
