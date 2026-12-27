import { inject, Injectable, Injector } from '@angular/core';
import { TUI_BREAKPOINT, TuiDialogService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { defaultIfEmpty } from 'rxjs';
import { S3ImageUploadDialogComponent } from './s3-image-upload-dialog.component';
import { S3ImageUploadInputs, S3ImageUploadOutputs } from './s3-image-upload.model';

@Injectable({
  providedIn: 'root',
})
export class S3ImageUploadModal {
  private readonly tuiDialogService = inject(TuiDialogService);
  private readonly breakpoint = inject(TUI_BREAKPOINT);

  /**
   * Show modal, where user can crop, scale, rotate image.
   * Resolves to blob if user choose "Apply". Blob will be image/webp (image/png in Safari).
   */
  show({
    injector,
    inputs,
  }: {
    injector?: Injector;
    inputs: S3ImageUploadInputs;
  }) {
    return this.tuiDialogService
      .open<S3ImageUploadOutputs>(
        new PolymorpheusComponent(S3ImageUploadDialogComponent, injector),
        {
          data: { ...inputs },
          closable: this.breakpoint() !== 'mobile',
          size: this.breakpoint() === 'mobile' ? 's' : null,
          appearance: this.breakpoint() === 'mobile' ? 'fullscreen' : 'taiga',
        },
      )
      .pipe(
        defaultIfEmpty({
          option: 'cancel',
        } as S3ImageUploadOutputs),
      );
  }
}
