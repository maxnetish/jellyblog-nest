import { ResolveFn } from '@angular/router';
import { PostResponse } from 'api-interfaces';
import { inject } from '@angular/core';
import { PublicPostsService } from '../public-posts.service';

/**
 * Получаем публикацию для страницы post-page, через route resolver,
 * так красивее, нет дергания подвала.
 */
export const postPageResolver: ResolveFn<PostResponse> = (route) => {
  const publicPostsService = inject(PublicPostsService);

  const slug = route.paramMap.get('slug');

  if (!slug) {
    // Так не должно быть, но чтобы TS был счастлив...
    throw new Error('Missing slug');
  }

  return publicPostsService.getPublicPost({slug});
}