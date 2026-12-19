import { z } from 'zod';
import { attachmentSchema } from './attachment';
import { PostContentType } from './post-content-type';
import { PostStatus } from './post-status';
import { PostVisibility } from './post-visibility';

export const postResponseSchema = z.object({
  id: z.string(),
  owner_id: z.string(),
  author: z.string().nullable(),
  status: z.enum(PostStatus),
  visibility: z.enum(PostVisibility),
  thumbnail_url: z.string().nullable(),
  slug: z.string(),
  title: z.string(),
  annotation: z.string().nullable(),
  content: z.string(),
  content_type: z.enum(PostContentType),
  tags: z.array(z.string()),
  attachments: z.array(attachmentSchema),
  created_at: z.string(),
  updated_at: z.string(),
});
export type PostResponse = z.infer<typeof postResponseSchema>;
