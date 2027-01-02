import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_URL } from '@jellyblog/frontend/util';
import { ChangePasswordRequest, UserWrapper } from 'api-interfaces';
import { UpdateProfileRequest } from 'api-interfaces';
import { LoginRequest } from 'api-interfaces';
import { RegisterRequest } from 'api-interfaces';
import { CreateInviteResponse } from 'api-interfaces';
import { Observable, shareReplay, Subject, tap } from 'rxjs';
import { User } from '@jellyblog/frontend/util';
import { isPlatformBrowser } from '@angular/common';

/**
 * Сервис для взаимодействия с auth-эндпоинтами бэкенда.
 *
 * Все токены хранятся в HTTP-only cookies (устанавливаются бэкендом).
 * Сервис не хранит токены в памяти или localStorage — cookies отправляются
 * браузером автоматически.
 *
 * @see backend/internal/auth/README_UI.md — полный контракт API
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly platformId = inject(PLATFORM_ID);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      // ТОлько в браузере. На сервере пользак всегда будет null.
      // Т.к. непонятно, как в запрос из SSR подложить куки из запроса в express.
      // Нейронки добавили какие то костыли в server.js для этого, долго старались.
      // Но это толком не работает.
      this.loadCurrentUser();
    }

    // We should apply empty subscribe else toSignal() in components will not receive any updates.
    this.currentUser$.subscribe();
  }

  /**
   * Аутентификация пользователя.
   *
   * Отправляет credentials бэкенду, который в случае успеха устанавливает
   * `access_token` и `refresh_token` в HTTP-only cookies.
   *
   * @param credentials — логин и пароль
   * @returns Observable с данными пользователя
   *
   * @see backend/internal/auth/README_UI.md — раздел "Login"
   * @see backend/internal/auth/handler.go — метод LoginHandler
   */
  login(credentials: LoginRequest): Observable<UserWrapper> {
    return this.http.post<UserWrapper>(`${API_URL}/auth/login`, credentials).pipe(
      tap((response) => {
        this.currentUserStream$.next(response.user);
      }),
    );
  }

  /**
   * Регистрация нового пользователя по приглашению.
   *
   * @param credentials — логин, пароль и токен приглашения
   * @returns Observable с данными пользователя
   *
   * @see backend/internal/auth/README_UI.md — раздел "Register"
   * @see backend/internal/auth/handler.go — метод RegisterHandler
   */
  register(credentials: RegisterRequest): Observable<UserWrapper> {
    return this.http.post<UserWrapper>(`${API_URL}/auth/register`, credentials).pipe(
      tap((response) => {
        this.currentUserStream$.next(response.user);
      }),
    );
  }

  /**
   * Создание приглашения для нового пользователя.
   *
   * Доступно только пользователям с ролью admin.
   *
   * @returns Observable с токеном приглашения и временем его истечения
   *
   * @see backend/internal/auth/README_UI.md — раздел "Invite"
   * @see backend/internal/auth/handler.go — метод InviteHandler
   */
  createInvite(): Observable<CreateInviteResponse> {
    return this.http.post<CreateInviteResponse>(`${API_URL}/auth/invite`, null);
  }

  /**
   * Выход из системы.
   *
   * Инвалидирует сессию на бэкенде. Бэкенд отправляет `Set-Cookie`
   * заголовки для очистки `access_token` и `refresh_token`.
   *
   * @returns Observable<void>
   *
   * @see backend/internal/auth/README_UI.md — раздел "Logout"
   * @see backend/internal/auth/handler.go — метод LogoutHandler
   */
  logout(): Observable<void> {
    return this.http.post<void>(`${API_URL}/auth/logout`, null).pipe(
      tap(() => {
        this.currentUserStream$.next(null);
      }),
    );
  }

  /**
   * Change password if current user.
   *
   * @see AuthController.changePassword
   */
  changePassword(request: ChangePasswordRequest) {
    return this.http.post<void>(
      `${API_URL}/auth/password`,
      request,
      {
        observe: 'body',
        responseType: 'json'
      },
    );
  }

  /**
   * Обновить профиль текущего пользователя
   */
  updateProfile(profile: UpdateProfileRequest): Observable<UserWrapper> {
    return this.http.patch<UserWrapper>(`${API_URL}/auth/user`, profile).pipe(
      tap((response) => {
        this.currentUserStream$.next(response.user);
      }),
    );
  }

  /**
   * Делает эмит после явного next, то есть после того как получили с сервера currentUser.
   * После этого все подпичики currentUser$ получат пользака или null.
   */
  private readonly currentUserStream$ = new Subject<User | null>();

  /**
   * Emits after we receive info about user (possible null).
   */
  readonly currentUser$ = this.currentUserStream$.pipe(shareReplay(1));

  /**
   * Получение текущего авторизованного пользователя.
   *
   * Бэкенд читает `access_token` из cookie и возвращает данные пользователя.
   * Если токен отсутствует или просрочен — возвращает `{ user: null }`.
   *
   * @returns Observable с данными пользователя или `{ user: null }`
   *
   * @see backend/internal/auth/README_UI.md — раздел "Get Current User"
   * @see backend/internal/auth/handler.go — метод GetCurrentUserHandler
   */
  private loadCurrentUser() {
    this.http.get<UserWrapper>(`${API_URL}/auth/user`).subscribe({
      next: (response) => {
        this.currentUserStream$.next(response.user || null);
      },
      error: () => {
        // Сеть/бэкенд недоступны — считаем, что пользователь не авторизован,
        // иначе currentUser$ никогда не эмитит и authGuard «подвисает».
        this.currentUserStream$.next(null);
      },
    });
  }
}
