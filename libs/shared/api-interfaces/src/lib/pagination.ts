import { SortDir } from './sort-dir';
import { z } from 'zod';

export const paginationSchema = z.object({
  page: z.int(),
  per_page: z.int(),
  total: z.int(),
  total_pages: z.int(),
  sort_by: z.string(),
  sort_dir: z.enum(SortDir),
});

export const paginatedSchema = <T extends z.ZodType>(entry: T) =>
  z.object({
    content: z.array(entry),
    pagination: paginationSchema,
  });
