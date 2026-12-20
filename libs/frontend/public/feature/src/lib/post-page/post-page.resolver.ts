import { ResolveFn } from '@angular/router';
import { PostResponse } from 'api-interfaces';
import { inject, makeStateKey, PLATFORM_ID, TransferState } from '@angular/core';
import { of, tap } from 'rxjs';
import { PublicPostsService } from '../public-posts.service';
import { isPlatformServer } from '@angular/common';

/**
 * Получаем публикацию для страницы post-page, через route resolver,
 * так красивее, нет дергания подвала.
 */
export const postPageResolver: ResolveFn<PostResponse> = (route) => {
  const transferState = inject(TransferState);
  const publicPostsService = inject(PublicPostsService);
  const platformId = inject(PLATFORM_ID);

  const slug = route.paramMap.get('slug');

  if (!slug) {
    // Так не должно быть, но чтобы TS был счастлив...
    throw new Error('Missing slug');
  }

  // Автоматическая гидратация здесь не работает, т.к.
  // запрос должен использовать авторизацию.
  // В этом случае SSR не записывает в transferState ответ от http.
  // Поэтому записываем так.
  // Если в transferState есть данные для страницы, используем их.
  const transferKey = makeStateKey<PostResponse>(`public-posts:${slug}`);
  const cached = transferState.get(transferKey, null);
  if (cached) {
    // Надо убрать после чтения, чтобы в следующий визит запросить актуальные данные с сервера
    transferState.remove(transferKey);
    return of(cached);
  }

  // А если нет, идем на бэк...
  return publicPostsService.getPublicPost({slug}).pipe(
    tap({
      next: (response) => {
        if (isPlatformServer(platformId)) {
          // Если страница генерируется в SSR, записываем в transferState данные для страницы.
          transferState.set(transferKey, response);
        }
      },
    }),
  );
}