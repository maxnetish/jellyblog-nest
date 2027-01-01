import { z } from 'zod';

export const cleanupRefreshTokensResponseSchema = z.object({
  deleted_count: z.int(),
});
export type CleanupRefreshTokensResponse = z.infer<typeof cleanupRefreshTokensResponseSchema>;
