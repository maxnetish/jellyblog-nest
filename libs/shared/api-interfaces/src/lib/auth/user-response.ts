import { z } from 'zod';

export const userResponseSchema = z.object({
  id: z.string(),
  login: z.string(),
  roles: z.array(z.string()),
  full_name: z.string().nullable(),
  birth_date: z.string().nullable(),
  location: z.string().nullable(),
  avatar_url: z.string().nullable(),
  about: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type UserResponse = z.infer<typeof userResponseSchema>;
