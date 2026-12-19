import { z } from 'zod';

export const createInviteResponseSchema = z.object({
  token: z.string(),
  expires_at: z.string(),
});
export type CreateInviteResponse = z.infer<typeof createInviteResponseSchema>;
