import { z } from 'zod';
import { notBlank } from '../utils/not-blank';

/**
 * Full profile replacement (PATCH /auth/user). Omitted or null fields are
 * cleared — the endpoint always targets the authenticated user.
 */
export const updateProfileRequestSchema = z.object({
  full_name: notBlank(z.string().max(256)).nullish(),
  birth_date: z.preprocess(
    // Go treats an empty date string as "clear the field"
    (v) => (v === '' ? null : v),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a valid date (YYYY-MM-DD)').nullish(),
  ),
  location: notBlank(z.string().max(256)).nullish(),
  avatar_url: z.url().max(500).nullish(),
  about: notBlank(z.string().max(4096)).nullish(),
});
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;
