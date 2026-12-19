import { z } from 'zod';
import { notBlank } from '../utils/not-blank';

// Every field is optional: omitted means "keep the current value", while null
// on the nullable columns clears them.
export const updateS3ConfigRequestSchema = z.object({
  config_name: notBlank(z.string().max(100)).optional(),
  s3_access_key: notBlank(z.string().max(255)).optional(),
  s3_access_secret: notBlank(z.string().max(500)).optional(),
  s3_endpoint: z.url().max(500).nullish(),
  s3_region: z.string().max(50).nullish(),
  s3_bucket: notBlank(z.string().max(63)).optional(),
  s3_public_end_point: z.url().max(500).optional(),
});
export type UpdateS3ConfigRequest = z.infer<typeof updateS3ConfigRequestSchema>;
