import { z } from 'zod';

export const loginRequestSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(8),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;
