import { Inject, Injectable } from '@nestjs/common';
import { AuthGuard as PassportAuthGuard } from '@nestjs/passport';
import type { ExecutionContext } from '@nestjs/common';
import { ApiException } from '../../common/api-exception';
import { AuthService } from './auth.service';
import { AUTH_CONFIG, type AuthConfig } from './auth-config';
import { REFRESH_TOKEN_COOKIE, setAuthCookies } from './auth-cookies';

interface RefreshDeps {
  auth: AuthService;
  config: AuthConfig;
}

/**
 * Resolves the user for the request: valid access token -> passport user;
 * otherwise a transparent refresh via the refresh_token cookie (new cookies
 * are set on the response); otherwise null (anonymous).
 * This is the Nest equivalent of the Go TransparentRefreshMiddleware.
 */
async function resolveUser(
  { auth, config }: RefreshDeps,
  context: ExecutionContext,
  user: unknown,
): Promise<unknown> {
  if (user) {
    return user;
  }
  const request = context.switchToHttp().getRequest();
  const response = context.switchToHttp().getResponse();
  const token: string | undefined = request.cookies?.[REFRESH_TOKEN_COOKIE];
  if (!token) {
    return null;
  }
  try {
    const { user: refreshed, accessToken, refreshToken } = await auth.fullRefresh(token);
    setAuthCookies(request, response, accessToken, refreshToken, config.tokenExpiry, config.refreshExpiry);
    request.user = refreshed;
    return refreshed;
  } catch {
    // invalid/expired refresh token — fall through as anonymous
    return null;
  }
}

@Injectable()
export class OptionalAuthGuard extends PassportAuthGuard('jwt') {
  protected readonly auth: AuthService;
  protected readonly config: AuthConfig;

  constructor(
    auth: AuthService,
    @Inject(AUTH_CONFIG) config: AuthConfig,
  ) {
    super();
    this.auth = auth;
    this.config = config;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override handleRequest(err: unknown, user: unknown, _info: unknown, context: ExecutionContext, _status?: unknown): any {
    return resolveUser({ auth: this.auth, config: this.config }, context, user);
  }
}

@Injectable()
export class AuthGuard extends OptionalAuthGuard {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  override handleRequest(err: unknown, user: unknown, _info: unknown, context: ExecutionContext, _status?: unknown): any {
    return (async () => {
      const authenticated = await resolveUser({ auth: this.auth, config: this.config }, context, user);
      if (!authenticated) {
        throw new ApiException(401, 'NOT_AUTHENTICATED', 'not authenticated');
      }
      return authenticated;
    })();
  }
}