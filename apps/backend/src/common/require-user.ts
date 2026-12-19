import type { Request } from 'express';
import { ApiException } from './api-exception';

/** Authenticated user of the request; guarded routes guarantee it, but the
 * request type still allows undefined. */
export const requireActor = (req: Request): Express.User => {
  if (!req.user) {
    throw new ApiException(401, 'NOT_AUTHENTICATED', 'not authenticated');
  }
  return req.user;
};

export const requireUser = (req: Request): string => requireActor(req).id;
