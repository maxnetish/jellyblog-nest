import { z } from 'zod';
import { ROLES } from './roles';

export const updateRolesRequestSchema = z.object({
  login: z.string(),
  roles: z.array(z.enum(ROLES)),
});
export type UpdateRolesRequest = z.infer<typeof updateRolesRequestSchema>;
