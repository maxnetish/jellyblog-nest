import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcryptjs';
import { ApiException } from '../../common/api-exception';
import { UsersService, type UserWithRoles } from '../users/users.service';
import { AUTH_CONFIG, type AuthConfig } from './auth-config';
import { RefreshTokenRepository } from './refresh-token.repository';
import { InvitationTokenRepository } from './invitation-token.repository';
import type { CreateInviteResponse } from 'api-interfaces';

const BCRYPT_ROUNDS = 10;
const INVITE_EXPIRY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(
    private readonly users: UsersService,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly inviteTokens: InvitationTokenRepository,
    private readonly jwt: JwtService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  private readonly logger = new Logger(AuthService.name);

  async onModuleInit(): Promise<void> {
    const login = process.env.ADMIN_LOGIN;
    if (!login) {
      this.logger.warn('ADMIN_LOGIN is not set, skipping admin bootstrap');
      return;
    }
    const password = process.env.ADMIN_PASSWORD ?? '';
    await this.users.bootstrapAdmin(login, await hash(password, BCRYPT_ROUNDS));
  }

  async login(
    login: string,
    password: string,
  ): Promise<{ user: UserWithRoles; accessToken: string; refreshToken: string }> {
    const user = await this.users.findByLogin(login);
    if (!user || !(await compare(password, user.passwordHash))) {
      throw new ApiException(401, 'INVALID_CREDENTIALS', 'invalid credentials');
    }
    return {
      user,
      accessToken: this.signAccessToken(user),
      refreshToken: await this.createRefreshToken(user.id),
    };
  }

  async register(
    login: string,
    password: string,
    invitationToken: string,
  ): Promise<{ user: UserWithRoles; accessToken: string; refreshToken: string }> {
    await this.consumeInviteToken(invitationToken, login);
    if (await this.users.findByLogin(login)) {
      throw new ApiException(409, 'DUPLICATE_LOGIN', 'login already taken');
    }
    const user = await this.users.create(login, await hash(password, BCRYPT_ROUNDS), []);
    return {
      user,
      accessToken: this.signAccessToken(user),
      refreshToken: await this.createRefreshToken(user.id),
    };
  }

  async createRefreshToken(userId: string): Promise<string> {
    return this.refreshTokens.create(
      userId,
      new Date(Date.now() + this.config.refreshExpiry * 1000),
    );
  }

  /** Rotates the refresh token: old one is deleted, a new pair is issued. */
  async fullRefresh(
    tokenValue: string,
  ): Promise<{ user: UserWithRoles; accessToken: string; refreshToken: string }> {
    const stored = await this.refreshTokens.findByToken(tokenValue);
    if (!stored) {
      throw new ApiException(401, 'REFRESH_TOKEN_INVALID', 'invalid refresh token');
    }
    if (stored.expiresAt.getTime() < Date.now()) {
      await this.refreshTokens.deleteByToken(tokenValue);
      throw new ApiException(401, 'REFRESH_TOKEN_EXPIRED', 'refresh token expired');
    }
    const user = await this.users.findById(stored.userId);
    if (!user) {
      throw new ApiException(401, 'REFRESH_TOKEN_INVALID', 'invalid refresh token');
    }
    await this.refreshTokens.deleteByToken(tokenValue);
    return {
      user,
      accessToken: this.signAccessToken(user),
      refreshToken: await this.createRefreshToken(user.id),
    };
  }

  async logout(tokenValue: string | undefined): Promise<void> {
    if (tokenValue) {
      await this.refreshTokens.deleteByToken(tokenValue);
    }
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new ApiException(400, 'USER_NOT_FOUND', 'user not found');
    }
    if (!(await compare(currentPassword, user.passwordHash))) {
      throw new ApiException(401, 'CURRENT_PASSWORD_INCORRECT', 'current password is incorrect');
    }
    await this.users.updatePassword(userId, await hash(newPassword, BCRYPT_ROUNDS));
  }

  async updateRoles(actorId: string, targetLogin: string, roleNames: string[]): Promise<void> {
    const actor = await this.users.findById(actorId);
    if (!actor?.roles.includes('admin')) {
      throw new ApiException(403, 'FORBIDDEN', 'forbidden');
    }
    const target = await this.users.findByLogin(targetLogin);
    if (!target) {
      throw new ApiException(400, 'USER_NOT_FOUND', 'user not found');
    }
    await this.users.setRoles(target.id, roleNames);
  }

  async updateProfile(userId: string, update: Parameters<UsersService['updateProfile']>[1]) {
    return this.users.updateProfile(userId, update);
  }

  async deleteUser(actorId: string, targetLogin: string): Promise<void> {
    const actor = await this.users.findById(actorId);
    if (!actor) {
      throw new ApiException(401, 'NOT_AUTHENTICATED', 'not authenticated');
    }
    if (!targetLogin) {
      await this.users.delete(actorId);
      return;
    }
    if (!actor.roles.includes('admin')) {
      throw new ApiException(403, 'FORBIDDEN', 'forbidden');
    }
    const target = await this.users.findByLogin(targetLogin);
    if (!target) {
      throw new ApiException(400, 'USER_NOT_FOUND', 'user not found');
    }
    await this.users.delete(target.id);
  }

  async createInviteToken(creatorId: string): Promise<CreateInviteResponse> {
    const expiresAt = new Date(Date.now() + INVITE_EXPIRY_MS);
    const token = await this.inviteTokens.create(creatorId, expiresAt);
    return { token, expires_at: expiresAt.toISOString() };
  }

  private async consumeInviteToken(token: string, login: string): Promise<void> {
    const stored = await this.inviteTokens.findByToken(token);
    if (!stored) {
      throw new ApiException(400, 'INVALID_INVITE_TOKEN', 'invalid invitation token');
    }
    if (stored.expiresAt.getTime() < Date.now()) {
      throw new ApiException(400, 'INVITE_TOKEN_EXPIRED', 'invitation token has expired');
    }
    if (stored.usedAt) {
      throw new ApiException(400, 'INVITE_TOKEN_USED', 'invitation token already used');
    }
    await this.inviteTokens.markAsUsed(token, login);
  }

  private signAccessToken(user: UserWithRoles): string {
    return this.jwt.sign({ sub: user.id }, { expiresIn: this.config.tokenExpiry });
  }
}