import { z } from 'zod';
import { PostVisibility } from './post-visibility';

export const updatePostVisibilityRequestSchema = z.object({
  visibility: z.enum(PostVisibility),
});
export type UpdatePostVisibilityRequest = z.infer<typeof updatePostVisibilityRequestSchema>;
