import { z } from 'zod';
import { notBlank } from '../utils/not-blank';

export const attachmentSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9]{8,10}$/, 'must be 8-10 alphanumeric characters'),
  url: z.url().max(500),
  label: notBlank(z.string().max(200)),
  description: z.string().max(1000).nullish(),
  size: z.number().int().min(1).nullish(),
  contentType: z.string().max(100).nullish(),
});
export type Attachment = z.infer<typeof attachmentSchema>;
