import { z } from 'zod';

export const tagCountSchema = z.object({
  tag: z.string(),
  count: z.int(),
});
export type TagCount = z.infer<typeof tagCountSchema>;

export const tagCountsResponseSchema = z.array(tagCountSchema);
export type TagCountsResponse = z.infer<typeof tagCountsResponseSchema>;

export const tagCountsRequestSchema = z.object({
  limit: z.coerce.number().int().min(1).max(1000).default(100),
});
export type TagCountsRequest = z.infer<typeof tagCountsRequestSchema>;
