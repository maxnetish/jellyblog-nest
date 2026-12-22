import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input, ViewEncapsulation,
} from '@angular/core';
import { type PostContentType } from './../../api/post-content-type';
import { MarkedCustom } from './../../utils/marked-custom';

// We use angular sanitizer instead of dompurify because dompurify hangs in SSR render

@Component({
  selector: 'app-post-content',
  template: `<div class="post-content" [innerHTML]="htmlContent()"></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: 'post-content.component.css',
  encapsulation: ViewEncapsulation.None,
})
export class PostContentComponent {
  private readonly markedCustom = inject(MarkedCustom);

  readonly source = input('');
  readonly contentType = input<PostContentType>('md');

  protected readonly htmlContent = computed(() => {
    const source = this.source();
    const rawHtml = this.contentType() === 'md'
      ? this.markedCustom.marked.parse(source, { async: false })
      : source;
    return rawHtml;
  });
}
