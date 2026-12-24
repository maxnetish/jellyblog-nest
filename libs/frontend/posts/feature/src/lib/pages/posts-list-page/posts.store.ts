import { PostsResponse } from 'api-interfaces';
import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { TuiNotificationService } from '@taiga-ui/core';
import {
  getState,
  patchState,
  signalMethod,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import { catchError, concatMap, EMPTY, exhaustMap, from, of, pipe, tap, toArray } from 'rxjs';
import { downloadAsJson, Paged } from '@jellyblog/frontend/util';
import { SortDir } from '@jellyblog/frontend/util';
import { CreatePostRequest } from 'api-interfaces';
import { PostStatus, PostVisibility } from '@jellyblog/frontend/posts/data-access';
import { PostsRequest } from '@jellyblog/frontend/posts/data-access';
import { PostsSortKeys } from '@jellyblog/frontend/posts/data-access';
import { PostsService } from '@jellyblog/frontend/posts/data-access';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { formatDate } from '@angular/common';

type PostsState = {
  posts: PostsResponse | null;
  pageSize: number;
  pageNumber: number;
  isLoading: boolean;
  criteria: PostsRequest;
  sortDir: SortDir;
  sortBy: PostsSortKeys;
  // ids of checked rows.
  // Здесь могут лежать id, которых сейчас реально на странице нет - это нормально.
  // Благодоря этому при пейджинации выделение сохраняется
  checkedIds: string[];
};

const initialState: PostsState = {
  posts: null,
  pageSize: 10,
  pageNumber: 0,
  isLoading: false,
  criteria: {},
  // Дефолты совпадают с дефолтами GET /api/posts на бэкенде
  sortDir: 'desc',
  sortBy: 'created_at',
  checkedIds: [],
};

export const PostsStore = signalStore(
  withState(initialState),
  withComputed((store) => (
    {
      totalPages: computed(() => store.posts()?.pagination.total_pages ?? 0),
      total: computed(() => store.posts()?.pagination.total ?? 0),
      content: computed(() => store.posts()?.content ?? []),
    }
  )),
  withComputed((store) => (
    {
      checkedAllValue: computed(() => {
        const checkedIds = store.checkedIds();
        return store.content().every((entry) => {
          return checkedIds.includes(entry.id);
        });
      }),
      checkedRows: computed(() => {
        const checkedIds = store.checkedIds();
        return store.content()
          .filter((entry) => checkedIds.includes(entry.id));
      }),
    }
  )),
  withMethods((store) => {
    const postsService = inject(PostsService);
    const notificationService = inject(TuiNotificationService);

    function loadPosts(state: PostsState) {
      return postsService.getPosts({
        // API is 1-based, while pageNumber in the store is 0-based (UI semantics)
        page: {
          page: state.pageNumber + 1,
          per_page: state.pageSize,
        } satisfies Paged,
        sort: {
          sort_by: state.sortBy,
          sort_dir: state.sortDir,
        },
        request: state.criteria,
      });
    }

    function onError(error: unknown, label = 'Error loading posts') {
      // Для HttpErrorResponse показываем текст, пришедший от сервера,
      // а не generic-сообщение.
      let message = 'An error occurred';

      if (error instanceof HttpErrorResponse) {
        message = error.error?.error ?? error.message;
      } else if (error instanceof Error) {
        message = error.message;
      }

      notificationService.open(message, {appearance: 'negative', label}).subscribe();
      patchState(store, {isLoading: false});
    }

    function reload() {
      patchState(store, {isLoading: true});
      const state = getState(store);
      loadPosts(state)
        .pipe(
          tap({
            next: (posts: PostsResponse) =>
              patchState(store, {posts, isLoading: false}),
          }),
          catchError((error: unknown) => {
            onError(error);
            return of(undefined);
          }),
        )
        .subscribe();
    }

    return {
      setPageNumber: (pageNumber: number) => {
        patchState(store, {pageNumber});
        reload();
      },
      setPageSize: (pageSize: number) => {
        patchState(store, {pageSize, pageNumber: 0});
        reload();
      },
      commitCriteria: signalMethod<PostsRequest>((criteria) => {
        patchState(store, {criteria, pageNumber: 0});
        reload();
      }),
      changeSortDir: signalMethod<SortDir>((sortDir) => {
        if (store.sortDir() === sortDir) {
          return;
        }
        patchState(store, {
          sortDir,
          pageNumber: 0,
        });
        reload();
      }),
      changeSortBy: signalMethod<PostsSortKeys>((sortBy) => {
        if (store.sortBy() === sortBy) {
          patchState(store, {sortDir: store.sortDir() === 'asc' ? 'desc' : 'asc', pageNumber: 0});
        } else {
          patchState(store, {sortBy, pageNumber: 0});
        }
        reload();
      }),
      /** Публикация/снятие публикации; в случае успеха обновляет строку в списке. */
      updateStatus: signalMethod<{ id: string; status: PostStatus }>(({id, status}) => {
        postsService
          .updateStatus({id, request: {status}})
          .pipe(
            tap((post) => {
              patchState(store, (state) => {
                const posts = state.posts;
                if (!posts) {
                  throw new Error('Missing posts in store');
                }
                return {
                  posts: {
                    ...posts,
                    content: posts.content.map((item) => {
                      if (item.id === post.id) {
                        return {
                          ...item,
                          status: post.status,
                          updated_at: post.updated_at,
                        };
                      }
                      return item;
                    }),
                  },
                };
              });
            }),
            catchError((error: unknown) => {
              onError(error, 'Error updating post status');
              return of(undefined);
            }),
          )
          .subscribe();
      }),
      /** Смена видимости публикации; в случае успеха обновляет строку в списке. */
      updateVisibility: signalMethod<{ id: string; visibility: PostVisibility }>(
        ({id, visibility}) => {
          postsService
            .updateVisibility({id, request: {visibility}})
            .pipe(
              tap((post) => {
                patchState(store, (state) => {
                  const posts = state.posts;
                  if (!posts) {
                    throw new Error('Missing posts in store');
                  }
                  return {
                    posts: {
                      ...posts,
                      content: posts.content.map((item) => {
                        if (item.id === post.id) {
                          return {
                            ...item,
                            visibility: post.visibility,
                            updated_at: post.updated_at,
                          };
                        }
                        return item;
                      }),
                    },
                  };
                });
              }),
              catchError((error: unknown) => {
                onError(error, 'Error updating post visibility');
                return of(undefined);
              }),
            )
            .subscribe();
        },
      ),
      /** Безвозвратное удаление публикации; в случае успеха список перезагружается. */
      deletePost: signalMethod<string>((id) => {
        postsService
          .deletePost({id})
          .pipe(
            tap(() => reload()),
            catchError((error: unknown) => {
              onError(error, 'Error deleting post');
              return of(undefined);
            }),
          )
          .subscribe();
      }),
      /**
       * Импорт публикаций: upsert по очереди, ошибка одной не прерывает остальные;
       * в конце список перезагружается с текущей пагинацией.
       */
      importPosts: (requests: CreatePostRequest[]) => {
        from(requests)
          .pipe(
            concatMap((request) =>
              postsService.upsert({request}).pipe(
                tap((post) =>
                  notificationService
                    .open(`Imported: ${post.title}`, {appearance: 'positive', label: 'Import'})
                    .subscribe(),
                ),
                catchError((error: unknown) => {
                  onError(error, 'Import failed');
                  return EMPTY;
                }),
              ),
            ),
          )
          .subscribe({complete: () => reload()});
      },
      /**
       * Поставили/сняли отметку строки
       */
      checkedRowToggle: signalMethod<{ id: string; checked: boolean }>(({id, checked}) => {
        if (checked) {
          patchState(store, {
            checkedIds: [...store.checkedIds(), id],
          });
        } else {
          patchState(store, {
            checkedIds: store.checkedIds().filter((entry) => entry !== id),
          });
        }
      }),
      checkedAllToggle: signalMethod<{ checked: boolean }>(({checked}) => {
        if (checked) {
          patchState(store, {
            checkedIds: [...store.checkedIds(), ...store.content().map((entry) => entry.id)],
          });
        } else {
          const contentIds = store.content().map((entry) => entry.id);
          patchState(store, {
            checkedIds: store.checkedIds().filter((entry) => !contentIds.includes(entry)),
          });
        }
      }),
      downloadCheckedPosts: rxMethod<void>(
        pipe(
          // Prevent double click
          exhaustMap(() => {
            const checkedIdsInPage = store.checkedRows().map((entry) => entry.id);
            if (!checkedIdsInPage.length) {
              return EMPTY;
            }
            return from(checkedIdsInPage).pipe(
              // fetch by one
              concatMap((id) => {
                return postsService.getById({id});
              }),
              toArray(),
            ).pipe(
              // throws if one failed
              catchError((err) => {
                onError(err, 'Download failed');
                return EMPTY;
              }),
            );
          }),
          catchError((err) => {
            onError(err, 'Download failed');
            return EMPTY;
          }),
          tap({
            next: ((dtos) => {
              try {
                downloadAsJson({
                  filename: `downloaded-posts-${formatDate(new Date(), 'dd-MM-yyyy-HH-mm', 'en')}`,
                  value: dtos,
                });
              } catch (err) {
                onError(err, 'Download failed');
              }
            }),
          }),
        ),
      ),
    };
  }),
);
