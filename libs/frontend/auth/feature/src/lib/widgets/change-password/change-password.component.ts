import { Component, inject, signal } from '@angular/core';
import { form, FormField, FormRoot, validateStandardSchema } from '@angular/forms/signals';
import { ChangePasswordRequest, changePasswordRequestSchema } from 'api-interfaces';
import { TuiForm, TuiHeader } from '@taiga-ui/layout';
import {
  TuiButton, TuiDialogContext,
  TuiErrorComponent,
  TuiErrorField,
  TuiIcon,
  TuiInputDirective,
  TuiLabel, TuiNotificationService,
  TuiTextfieldComponent,
  TuiTitle,
} from '@taiga-ui/core';
import { TuiButtonLoading, TuiPassword } from '@taiga-ui/kit';
import { POLYMORPHEUS_CONTEXT } from '@taiga-ui/polymorpheus';
import { ChangePasswordOutput } from './change-password.model';
import { AuthService } from '@jellyblog/frontend/auth/data-access';
import { firstValueFrom } from 'rxjs';

@Component({
  imports: [
    FormRoot,
    TuiForm,
    TuiHeader,
    TuiTitle,
    TuiErrorComponent,
    TuiErrorField,
    TuiIcon,
    TuiInputDirective,
    TuiLabel,
    TuiPassword,
    TuiTextfieldComponent,
    FormField,
    TuiButton,
    TuiButtonLoading,
  ],
  templateUrl: './change-password.component.html',
  styleUrl: './change-password.component.scss',
})
export class ChangePasswordComponent {
  private readonly notificationService = inject(TuiNotificationService);
  private authService = inject(AuthService);
  protected readonly context = inject<TuiDialogContext<ChangePasswordOutput, unknown>>(
    POLYMORPHEUS_CONTEXT,
    {optional: true},
  );
  private changePasswordFormModel = signal<ChangePasswordRequest>({
    current_password: '',
    new_password: '',
  });
  protected readonly changePasswordForm = form(this.changePasswordFormModel, (schemaPath) => {
    validateStandardSchema(schemaPath, changePasswordRequestSchema);
  }, {
    submission: {
      // Calls if form valid
      action: async (field) => {
        const formValue = field().value();

        try {
          await firstValueFrom(this.authService.changePassword(formValue));
          this.notificationService.open('Successfully changed password', {
            appearance: 'info',
          }).subscribe();
        } catch (e: any) {
          this.notificationService.open(
             e?.status === 401 ? 'Change password failed, check old password.' : (e?.error?.error || 'Unknown failure'),
            {
              label: 'Failed',
              appearance: 'negative',
            },
          ).subscribe();
          return {kind: 'changePasswordFail', message: 'Failed change password', error: e};
        }

        this.context?.completeWith({option: 'ok'});
        return;
      },
    },
  });
}
