import { z } from 'zod';
import { PostContentType } from './post-content-type';
import { PostStatus } from './post-status';
import { PostVisibility } from './post-visibility';

/** Short post card for the lists; full data comes from GET /posts/:id. */
export const postSummaryResponseSchema = z.object({
  id: z.string(),
  author: z.string().nullable(),
  thumbnail_url: z.string().nullable(),
  slug: z.string(),
  title: z.string(),
  annotation: z.string().nullable(),
  status: z.enum(PostStatus),
  visibility: z.enum(PostVisibility),
  content_type: z.enum(PostContentType),
  tags: z.array(z.string()),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PostSummaryResponse = z.infer<typeof postSummaryResponseSchema>;
