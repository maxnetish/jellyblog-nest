import { createHash } from 'node:crypto';

/** SHA-256 hash (hex) — tokens are stored hashed, like in the Go backend. */
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');