import { z } from 'zod';
import { paginatedSchema } from '../pagination';
import { postSummaryResponseSchema } from './post-summary-response';

export const postsResponseSchema = paginatedSchema(postSummaryResponseSchema);
export type PostsResponse = z.infer<typeof postsResponseSchema>;
