import type { UserResponse } from 'api-interfaces';

/** Пользователь API (nullable-поля, как в контракте бэкенда). */
export type User = UserResponse;

/** Отображаемое имя пользователя: полное имя, иначе логин, иначе пустая строка. */
export function userDisplayName(user: User | null): string {
  return user?.full_name?.trim() || user?.login || '';
}
