import { PostResponse, PostsResponse } from 'api-interfaces';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '@jellyblog/frontend/util';

/**
 * Сервис для работы с публикациями открытой части через /api/public/posts.
 *
 * Эндпоинт не требует авторизации, но монтируется под прозрачным
 * refresh-middleware: при валидной сессии посетитель дополнительно видит
 * свои опубликованные private/registered посты. В SSR cookies браузера
 * пробрасывает ssrCookieInterceptor.
 *
 * @see backend/internal/posts/handler.go — метод ListPublicPosts
 * @see GET /api/public/posts
 */
@Injectable({
  providedIn: 'root',
})
export class PublicPostsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_URL}/public/posts`;

  /**
   * Пагинированный список публикаций открытой части.
   * Сортировка — дефолты бэка: created_at, от поздних к ранним.
   *
   * @param page — номер страницы (1-based)
   * @param tag — фильтр по тегу (регистронезависимый) или null
   * @returns Observable<PostsResponse>
   */
  getPublicPosts({
    page,
    per_page,
    tag,
  }: {
    page: number;
    per_page: number;
    tag: string | null;
  }): Observable<PostsResponse> {
    return this.http.get<PostsResponse>(this.baseUrl, {
      params: {
        page,
        per_page,
        ...(
          tag ? {tags: tag} : {}
        ),
      },
    });
  }

  getPublicPost({slug}: { slug: string }) {
    return this.http.get<PostResponse>(
      `${this.baseUrl}/by-slug/${slug}`,
    );
  }
}
