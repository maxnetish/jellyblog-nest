import { Component, inject, OnDestroy } from '@angular/core';
import { TuiButton, TuiNotificationService } from '@taiga-ui/core';
import { MaintenanceService } from '@jellyblog/frontend/maintenance/data-access';
import { Subject, exhaustMap, tap } from 'rxjs';

@Component({
  selector: 'app-maintenance-page',
  imports: [
    TuiButton,
  ],
  templateUrl: './maintenance-page.component.html',
  styleUrl: './maintenance-page.component.scss',
})
export class MaintenancePageComponent implements OnDestroy {
  protected readonly maintenanceService = inject(MaintenanceService);
  private readonly notificationService = inject(TuiNotificationService);

  protected readonly removeExpiredResreshTokens = new Subject<void>();

  private readonly removeExpiredRefreshTokensSubscription = this.removeExpiredResreshTokens.pipe(
    exhaustMap(() => {
      return this.maintenanceService.deleteExpiredRefreshTokens();
    }),
    tap({
      next: (result) => {
        if (result.deleted_count) {
          this.notificationService.open(`Successfully remove ${result.deleted_count} expired refresh tokens`, {
            appearance: 'info',
            label: 'Remove expired',
          }).subscribe();
        } else {
          this.notificationService.open(`We had no expired refresh tokens`, {
            appearance: 'warning',
            label: 'Remove expired',
          }).subscribe();
        }
      },
      error: (err) => {
        this.notificationService.open(`Failed remove. ${err.message || ''}`, {
          appearance: 'negative',
          label: 'Remove expired',
        }).subscribe();
      },
    }),
  ).subscribe();

  ngOnDestroy(): void {
    this.removeExpiredRefreshTokensSubscription.unsubscribe();
  }
}
