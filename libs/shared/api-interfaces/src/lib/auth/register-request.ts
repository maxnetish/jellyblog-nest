import { z } from 'zod';
import { passwordSchema } from '../utils/password';

export const registerRequestSchema = z.object({
  login: z.string().min(1).max(100),
  password: passwordSchema,
  invitation_token: z.string(),
});
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
