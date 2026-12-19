import { z } from 'zod';
import { notBlank } from '../utils/not-blank';

export const createS3ConfigRequestSchema = z.object({
  config_name: notBlank(z.string().max(100)),
  s3_access_key: notBlank(z.string().max(255)),
  s3_access_secret: notBlank(z.string().max(500)),
  s3_endpoint: z.url().max(500).nullish(),
  s3_region: z.string().max(50).nullish(),
  s3_bucket: notBlank(z.string().max(63)),
  s3_public_end_point: z.url().max(500),
});
export type CreateS3ConfigRequest = z.infer<typeof createS3ConfigRequestSchema>;
