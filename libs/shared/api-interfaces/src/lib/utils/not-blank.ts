import { z } from 'zod';

// "notblank": non-empty after trimming whitespace
export const notBlank = (schema: z.ZodString) =>
  schema.refine((v) => v.trim().length > 0, 'must not be blank');
