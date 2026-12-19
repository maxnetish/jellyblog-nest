import { z } from 'zod';
import { fieldErrorSchema } from './field-error';

export const errorResponseSchema = z.object({
  error: z.string(),
  code: z.string(),
  details: z.array(fieldErrorSchema).optional(),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
