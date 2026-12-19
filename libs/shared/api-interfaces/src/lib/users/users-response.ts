import { z } from 'zod';
import { paginatedSchema } from '../pagination';
import { userResponseSchema } from '../auth';

export const usersResponseSchema = paginatedSchema(userResponseSchema);

export type UsersResponse = z.infer<typeof usersResponseSchema>;