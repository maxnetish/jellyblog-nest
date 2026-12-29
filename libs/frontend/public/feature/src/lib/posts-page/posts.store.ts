import { PostsResponse } from 'api-interfaces';
import { inject } from '@angular/core';
import { TuiNotificationService } from '@taiga-ui/core';
import { patchState, signalMethod, signalStore, withMethods, withState } from '@ngrx/signals';
import { catchError, of, tap } from 'rxjs';
import { PublicPostsService } from '../public-posts.service';

type PublicPostsState = {
  /** То, что отдаёт GET /api/public/posts для текущих page/tag. */
  pageData: PostsResponse | null;
  /** Страница пейджинации, 1-based (совпадает с семантикой бэка). */
  page: number;
  per_page: number;
  /** Тег для фильтрации или null. */
  tag: string | null;
};

const initialState: PublicPostsState = {
  pageData: null,
  page: 1,
  per_page: 5,
  tag: null,
};

export const PostsStore = signalStore(
  {providedIn: 'root'},
  withState(initialState),
  withMethods((store) => {
    const publicPostsService = inject(PublicPostsService);
    const notificationService = inject(TuiNotificationService);

    return {
      /**
       * Заполняет pageData по указанным page/tag. Параметры принимает явно,
       * потому что при инициализации компонента они уже могут прийти из роута.
       */
      loadPosts: signalMethod<{ page: number; tag: string | null }>(({ page, tag }) => {
        patchState(store, { page, tag });

        publicPostsService
          .getPublicPosts({
            page,
            per_page: store.per_page(),
            tag,
          })
          .pipe(
            tap((pageData) => {
              patchState(store, { pageData });
            }),
            catchError((error: unknown) => {
              const message =
                error instanceof Error ? error.message : 'An error occurred';
              notificationService
                .open(message, { appearance: 'negative', label: 'Error loading posts' })
                .subscribe();
              return of(undefined);
            }),
          )
          .subscribe();
      }),
    };
  }),
);
