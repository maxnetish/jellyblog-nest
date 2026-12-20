import { ChangeDetectionStrategy, Component, inject, PLATFORM_ID } from '@angular/core';
import {
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
  Router,
  RouterOutlet,
} from '@angular/router';
import { UserInfoComponent } from '@jellyblog/frontend/auth/feature';
import { TuiElasticContainer } from '@taiga-ui/layout';
import { toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, filter, map } from 'rxjs';
import { isPlatformServer } from '@angular/common';

@Component({
  selector: 'app-public-root-page',
  imports: [UserInfoComponent, RouterOutlet, TuiElasticContainer],
  templateUrl: './public-root-page.html',
  styleUrl: './public-root-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicRootPage {
  private readonly router = inject(Router);
  private readonly platfomId = inject(PLATFORM_ID);

  protected readonly navigating = toSignal(
    this.router.events.pipe(
      map((emit) => {
        if (isPlatformServer(this.platfomId)) {
          return EMPTY;
        }
        return emit;
      }),
      filter((ev) => {
        return ev instanceof NavigationStart
          || ev instanceof NavigationEnd
          || ev instanceof NavigationCancel
          || ev instanceof NavigationError;
      }),
      map((ev) => {
        return ev instanceof NavigationStart;
      }),
    ),
    {initialValue: false},
  );
}
