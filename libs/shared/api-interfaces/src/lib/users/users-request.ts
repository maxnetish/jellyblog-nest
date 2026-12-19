import { z } from 'zod';
import { ROLES } from '../auth';
import { SortDir } from '../sort-dir';

export const UsersListSortKey = ['login', 'created_at', 'updated_at'] as const;

/**
 * The roles query param is repeatable: ?roles=admin&roles=reader arrives as an
 * array, a single ?roles=admin arrives as a string.
 */
const toRoleList = (value: unknown): unknown => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value;
  }
  return [value];
};

export const usersRequestSchema = z.object({
  roles: z.preprocess(toRoleList, z.array(z.enum(ROLES)).optional()),
  search: z.string().trim().max(100).optional(),
  sort_by: z.enum(UsersListSortKey).default('login'),
  sort_dir: z.enum(SortDir).default('asc'),
  // Query values arrive as strings; coercion also keeps .default() working
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(10),
});

export type UsersRequest = z.infer<typeof usersRequestSchema>;
