import type { Request, Response } from 'express';

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';

const isSecure = (req: Request): boolean =>
  req.secure || process.env.SECURE_COOKIES === 'true';

export const setAuthCookies = (
  req: Request,
  res: Response,
  accessToken: string,
  refreshToken: string,
  tokenExpirySec: number,
  refreshExpirySec: number,
): void => {
  const base = {
    httpOnly: true,
    secure: isSecure(req),
    path: '/',
    sameSite: 'lax' as const,
  };
  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, { ...base, maxAge: tokenExpirySec * 1000 });
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, { ...base, maxAge: refreshExpirySec * 1000 });
};

export const clearAuthCookies = (res: Response): void => {
  res.clearCookie(ACCESS_TOKEN_COOKIE, { path: '/' });
  res.clearCookie(REFRESH_TOKEN_COOKIE, { path: '/' });
};