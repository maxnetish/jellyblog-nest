import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { UserInfoComponent } from '@jellyblog/frontend/auth/feature';

@Component({
  selector: 'app-public-root-page',
  imports: [UserInfoComponent, RouterOutlet],
  templateUrl: './public-root-page.html',
  styleUrl: './public-root-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicRootPage {}
