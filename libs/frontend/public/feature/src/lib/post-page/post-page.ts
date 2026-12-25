import { Component, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PostResponse } from 'api-interfaces';
import { DatePipe } from '@angular/common';
import { PostContentComponent } from '@jellyblog/frontend/util';
import { Title } from '@angular/platform-browser';


@Component({
  imports: [
    DatePipe,
    PostContentComponent,
    RouterLink,
  ],
  selector: 'app-post-page',
  styleUrl: './post-page.css',
  templateUrl: './post-page.html',
})
export class PostPage {
  readonly postData = input.required<PostResponse>();
  private titleService = inject(Title);

  constructor() {
    effect((cleanup) => {
      const defaultTitle = 'Jellyblog';
      const post = this.postData();
      if (post?.title) {
        this.titleService.setTitle(`${defaultTitle} | ${post.title}`);
      }
      cleanup(() => {
        this.titleService.setTitle(defaultTitle);
      });
    })
  }
}
