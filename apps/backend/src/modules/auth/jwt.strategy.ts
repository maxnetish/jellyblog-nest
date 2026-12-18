import { Inject, Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { UsersService } from '../users/users.service';
import { AUTH_CONFIG, type AuthConfig } from './auth-config';
import { ACCESS_TOKEN_COOKIE } from './auth-cookies';

/** Bearer header first, then the access_token cookie (same order as the Go backend). */
const extractJwt = (req: Request): string | undefined => {
  const header = req.headers.authorization;
  if (header?.toLowerCase().startsWith('bearer ')) {
    return header.slice(7);
  }
  return req.cookies?.[ACCESS_TOKEN_COOKIE];
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    @Inject(AUTH_CONFIG) config: AuthConfig,
    private readonly users: UsersService,
  ) {
    super({
      jwtFromRequest: extractJwt,
      secretOrKey: config.jwtSecret,
    });
  }

  async validate(payload: { sub: string }) {
    return (await this.users.findById(payload.sub)) ?? false;
  }
}