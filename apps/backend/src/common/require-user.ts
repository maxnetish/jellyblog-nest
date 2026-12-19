import type { Request } from 'express';
import { ApiException } from './api-exception';

/** ID of the authenticated user; guarded routes guarantee it, but the request
 * type still allows undefined. */
export const requireUser = (req: Request): string => {
  if (!req.user) {
    throw new ApiException(401, 'NOT_AUTHENTICATED', 'not authenticated');
  }
  return req.user.id;
};
