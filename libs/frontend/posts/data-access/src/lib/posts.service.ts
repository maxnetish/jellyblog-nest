import { PostsResponse } from 'api-interfaces';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@jellyblog/frontend/util';
import { Paged } from '@jellyblog/frontend/util';
import { Sort } from '@jellyblog/frontend/util';
import { CreatePostRequest } from 'api-interfaces';
import { PostResponse } from './model/post-response';
import { PostsRequest } from './model/posts-filter';
import { PostsSortKeys } from './model/posts-sort-keys';
import { UpdatePostStatusRequest } from 'api-interfaces';
import { UpdatePostVisibilityRequest } from 'api-interfaces';

/** Сервис для работы с публикациями через /api/posts. */
@Injectable({
  providedIn: 'root',
})
export class PostsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/posts`;

  /**
   * Возвращает пагинированный список публикаций.
   *
   * @param params — фильтры и пагинация
   * @returns Observable<PostsResponse>
   *
   * @see backend/internal/posts/handler.go — метод ListPosts
   * @see GET /api/posts
   */
  getPosts({request, page, sort}: {
    request?: PostsRequest;
    page?: Paged;
    sort?: Sort<PostsSortKeys>;
  }): Observable<PostsResponse> {
    return this.http.get<PostsResponse>(
      this.baseUrl,
      {
        params: {
          ...page,
          ...sort,
          search: request?.search || [],
          status: request?.status || [],
          created_at_from: request?.created_at_from || [],
          created_at_to: request?.created_at_to || [],
        },
      }
    );
  }

  /**
   * Полная публикация для формы редактирования.
   *
   * @see GET /api/posts/{id}
   */
  getById({ id }: { id: string }): Observable<PostResponse> {
    return this.http.get<PostResponse>(`${this.baseUrl}/${id}`);
  }

  /**
   * Создание или обновление публикации (upsert по `request.id`).
   *
   * @see POST /api/posts
   */
  upsert({ request }: { request: CreatePostRequest }): Observable<PostResponse> {
    return this.http.post<PostResponse>(this.baseUrl, request);
  }

  /**
   * Публикация или снятие публикации.
   *
   * @see backend/internal/posts/handler.go — метод UpdatePostStatus
   * @see PATCH /api/posts/{id}/status
   */
  updateStatus({
    id,
    request,
  }: {
    id: string;
    request: UpdatePostStatusRequest;
  }): Observable<PostResponse> {
    return this.http.patch<PostResponse>(`${this.baseUrl}/${id}/status`, request);
  }

  /**
   * Смена видимости публикации.
   *
   * @see backend/internal/posts/handler.go — метод UpdatePostVisibility
   * @see PATCH /api/posts/{id}/visibility
   */
  updateVisibility({
    id,
    request,
  }: {
    id: string;
    request: UpdatePostVisibilityRequest;
  }): Observable<PostResponse> {
    return this.http.patch<PostResponse>(`${this.baseUrl}/${id}/visibility`, request);
  }

  /**
   * Безвозвратное удаление публикации (только для админа).
   *
   * @see backend/internal/posts/handler.go — метод DeletePost
   * @see DELETE /api/posts/{id}
   */
  deletePost({ id }: { id: string }): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }
}
