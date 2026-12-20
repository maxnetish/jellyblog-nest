import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PostResponse } from 'api-interfaces';
import { DatePipe } from '@angular/common';
import { PostContentComponent } from '@jellyblog/frontend/util';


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
}
