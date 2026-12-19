import { UsersResponse } from 'api-interfaces';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '@jellyblog/frontend/util';
import { UpdateRolesRequest } from 'api-interfaces';
import { UsersRequest } from './model/users-filter';
import { Sort } from '@jellyblog/frontend/util';
import { Paged } from '@jellyblog/frontend/util';
import { UsersSortKeys } from './model/users-sort-keys';

/**
 * Сервис для управления пользователями (только для админов).
 *
 * Позволяет получать список пользователей, изменять их роли и удалять аккаунты.
 */
@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = API_URL;

  /**
   * Возвращает пагинированный список пользователей.
   *
   * @param params — фильтры и пагинация
   * @returns Observable<UsersResponse>
   *
   * @see backend/internal/users/handler.go — метод ListUsers
   * @see GET /api/users
   */
  getUsers({request, page, sort}: {
    request?: UsersRequest;
    page?: Paged;
    sort?: Sort<UsersSortKeys>;
  }) {
    return this.http.get<UsersResponse>(
      `${this.baseUrl}/users`,
      {
        params: {
          ...page,
          ...sort,
          roles: request?.roles || [],
          search: request?.search || [],
        },
      }
    );
  }

  /**
   * Устанавливает роли для пользователя.
   *
   * @param request — логин целевого пользователя и список ролей (может быть пустым)
   * @returns Observable<void>
   *
   * @see backend/internal/auth/handler.go — метод SetRoles
   * @see POST /api/auth/roles
   */
  setRoles(request: UpdateRolesRequest): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/auth/roles`, request);
  }

  /**
   * Удаляет пользователя.
   *
   * @param login — логин пользователя для удаления
   * @returns Observable<void>
   *
   * @see backend/internal/auth/handler.go — метод DeleteUser
   * @see DELETE /api/auth/user
   */
  deleteUser(login: string): Observable<void> {
    // Бэкенд читает login из query-параметров (r.URL.Query().Get("login")),
    // без него он удалит аккаунт текущего пользователя.
    return this.http.delete<void>(`${this.baseUrl}/auth/user`, { params: { login } });
  }
}
