import { z } from 'zod';
import { userResponseSchema } from './user-response';

export const userWrapperSchema = z.object({
  user: userResponseSchema.nullable(),
});
export type UserWrapper = z.infer<typeof userWrapperSchema>;
