import { z } from 'zod';
import { passwordSchema } from '../utils/password';

export const changePasswordRequestSchema = z.object({
  current_password: z.string().max(128),
  new_password: passwordSchema,
});
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;
