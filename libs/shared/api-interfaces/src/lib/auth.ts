import { z } from 'zod';

/**
 * Auth API contract — single source of truth for server validation
 * (StandardSchemaValidationPipe + OpenAPI) and future client forms.
 *
 * Field names are snake_case to match the JSON API contract 1:1.
 */

// Go "passwd" rule: >= 8 chars with uppercase, lowercase, digit and special
// character (Unicode-aware, like the Go validator).
const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine(
    (v) =>
      /\p{Lu}/u.test(v) && /\p{Ll}/u.test(v) && /\p{N}/u.test(v) && /[^\p{L}\p{N}]/u.test(v),
    'must be at least 8 characters with uppercase, lowercase, digit and special character',
  );

// "notblank": non-empty after trimming whitespace
const notBlank = (schema: z.ZodString) =>
  schema.refine((v) => v.trim().length > 0, 'must not be blank');

export const loginRequestSchema = z.object({
  login: z.string().min(1),
  password: z.string().min(8),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const registerRequestSchema = z.object({
  login: z.string().min(1).max(100),
  password: passwordSchema,
  invitation_token: z.string(),
});
export type RegisterRequest = z.infer<typeof registerRequestSchema>;

export const changePasswordRequestSchema = z.object({
  current_password: z.string().max(128),
  new_password: passwordSchema,
});
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;

/**
 * Full profile replacement (PATCH /auth/user). Omitted or null fields are
 * cleared — the endpoint always targets the authenticated user.
 */
export const updateProfileRequestSchema = z.object({
  full_name: notBlank(z.string().max(256)).nullish(),
  birth_date: z.preprocess(
    // Go treats an empty date string as "clear the field"
    (v) => (v === '' ? null : v),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a valid date (YYYY-MM-DD)').nullish(),
  ),
  location: notBlank(z.string().max(256)).nullish(),
  avatar_url: z.url().max(500).nullish(),
  about: notBlank(z.string().max(4096)).nullish(),
});
export type UpdateProfileRequest = z.infer<typeof updateProfileRequestSchema>;

export const ROLES = ['admin', 'author', 'reader'] as const;

export const updateRolesRequestSchema = z.object({
  login: z.string(),
  roles: z.array(z.enum(ROLES)),
});
export type UpdateRolesRequest = z.infer<typeof updateRolesRequestSchema>;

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

export const userWrapperSchema = z.object({
  user: userResponseSchema.nullable(),
});
export type UserWrapper = z.infer<typeof userWrapperSchema>;

export const createInviteResponseSchema = z.object({
  token: z.string(),
  expires_at: z.string(),
});
export type CreateInviteResponse = z.infer<typeof createInviteResponseSchema>;

export const fieldErrorSchema = z.object({
  field: z.string(),
  message: z.string(),
});

export const errorResponseSchema = z.object({
  error: z.string(),
  code: z.string(),
  details: z.array(fieldErrorSchema).optional(),
});
export type ErrorResponse = z.infer<typeof errorResponseSchema>;