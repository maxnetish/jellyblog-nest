import { z } from 'zod';

// Go "passwd" rule: >= 8 chars with uppercase, lowercase, digit and special
// character (Unicode-aware, like the Go validator).
export const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine(
    (v) =>
      /\p{Lu}/u.test(v) && /\p{Ll}/u.test(v) && /\p{N}/u.test(v) && /[^\p{L}\p{N}]/u.test(v),
    'must be at least 8 characters with uppercase, lowercase, digit and special character',
  );
