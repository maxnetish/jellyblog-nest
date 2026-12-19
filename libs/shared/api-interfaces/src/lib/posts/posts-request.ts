import { z } from 'zod';
import { SortDir } from '../sort-dir';
import { PostStatus } from './post-status';

export const PostsSortKey = ['created_at', 'updated_at', 'author', 'status', 'title'] as const;
export const PublicPostsSortKey = ['created_at', 'updated_at', 'title'] as const;

/** Repeated query params arrive as arrays, single values as strings. */
const toArray = (value: unknown): unknown => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value;
  }
  return [value];
};

// Date-only filter; treated as a UTC day like the Go backend.
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a valid date (YYYY-MM-DD)')
  .refine(
    (value) => {
      const date = new Date(`${value}T00:00:00.000Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
    },
    'must be a valid date (YYYY-MM-DD)',
  );

const listQueryFields = {
  search: z.string().trim().max(100).optional(),
  tags: z.preprocess(toArray, z.array(z.string().trim().min(1).max(50)).optional()),
  created_at_from: isoDate.optional(),
  created_at_to: isoDate.optional(),
  sort_dir: z.enum(SortDir).default('desc'),
  // Query values arrive as strings; coercion also keeps .default() working
  page: z.coerce.number().int().min(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).default(10),
};

/** Query of GET /posts (admin sees all posts, author only own ones). */
export const postsRequestSchema = z.object({
  ...listQueryFields,
  status: z.preprocess(toArray, z.array(z.enum(PostStatus)).optional()),
  sort_by: z.enum(PostsSortKey).default('created_at'),
});
export type PostsRequest = z.infer<typeof postsRequestSchema>;

/** Query of GET /public/posts: status is forced to published, no author/status sorting. */
export const publicPostsRequestSchema = z.object({
  ...listQueryFields,
  sort_by: z.enum(PublicPostsSortKey).default('created_at'),
});
export type PublicPostsRequest = z.infer<typeof publicPostsRequestSchema>;
