import { z } from 'zod';
import { notBlank } from '../utils/not-blank';
import { attachmentSchema } from './attachment';
import { PostContentType } from './post-content-type';

/**
 * POST /posts both creates and updates: when a post with this id exists it is
 * updated, otherwise created. owner_id, status and visibility are not editable
 * through this request.
 */
export const createPostRequestSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9]{8,10}$/, 'must be 8-10 alphanumeric characters'),
  author: z.string().max(100).nullish(),
  thumbnailUrl: z.url().max(500).nullish(),
  slug: z
    .string()
    .max(255)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a valid slug (lowercase letters, numbers, hyphens)'),
  title: notBlank(z.string().max(500)),
  annotation: z.string().max(1000).nullish(),
  content: notBlank(z.string().max(100000)),
  contentType: z.enum(PostContentType),
  tags: z.array(notBlank(z.string().max(50))).optional(),
  attachments: z.array(attachmentSchema).optional(),
  created_at: z.iso.datetime({ offset: true }).nullish(),
  updated_at: z.iso.datetime({ offset: true }).nullish(),
});
export type CreatePostRequest = z.infer<typeof createPostRequestSchema>;
