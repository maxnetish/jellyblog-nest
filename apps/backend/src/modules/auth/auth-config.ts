import type { InjectionToken } from '@nestjs/common';

export interface AuthConfig {
  jwtSecret: string;
  /** Access token lifetime in seconds */
  tokenExpiry: number;
  /** Refresh token lifetime in seconds */
  refreshExpiry: number;
}

// Nest 12: InjectionToken is a type-only export, so use a plain symbol
export const AUTH_CONFIG: InjectionToken = Symbol('AUTH_CONFIG');

const intEnv = (name: string, fallback: number): number => {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

export const authConfigFactory = (): AuthConfig => ({
  jwtSecret: process.env.JWT_SECRET || 'default-secret-change-me',
  tokenExpiry: intEnv('TOKEN_EXPIRY', 15 * 60),
  refreshExpiry: intEnv('REFRESH_EXPIRY', 7 * 24 * 60 * 60),
});