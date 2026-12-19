import { Role } from '@jellyblog/frontend/util';

/**
 * Параметры фильтрации для списика пользователей
 */
export interface UsersRequest {
  /**
   * Роли
   */
  roles?: Role[];
  /**
   * Поисковая строка
   */
  search?: string;
}
