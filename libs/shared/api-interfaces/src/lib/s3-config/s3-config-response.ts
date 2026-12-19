import { z } from 'zod';

export const s3ConfigResponseSchema = z.object({
  id: z.string(),
  config_name: z.string(),
  s3_access_key: z.string(),
  s3_access_secret: z.string(),
  s3_endpoint: z.string().nullable(),
  s3_region: z.string().nullable(),
  s3_bucket: z.string(),
  s3_public_end_point: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type S3ConfigResponse = z.infer<typeof s3ConfigResponseSchema>;
