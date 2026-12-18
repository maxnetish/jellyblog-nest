import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  changePasswordRequestSchema,
  createInviteResponseSchema,
  loginRequestSchema,
  registerRequestSchema,
  updateProfileRequestSchema,
  updateRolesRequestSchema,
  userWrapperSchema,
  type ChangePasswordRequest,
  type LoginRequest,
  type RegisterRequest,
  type UpdateProfileRequest,
  type UpdateRolesRequest,
  type UserResponse,
} from 'api-interfaces';
import { ApiException } from '../../common/api-exception';
import { toUserResponse } from '../users/users.service';
import { AuthService } from './auth.service';
import { AUTH_CONFIG, type AuthConfig } from './auth-config';
import {
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  setAuthCookies,
} from './auth-cookies';
import { AuthGuard, OptionalAuthGuard } from './auth.guard';
import { Roles, RolesGuard } from './roles.guard';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    @Inject(AUTH_CONFIG) private readonly config: AuthConfig,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ standardSchema: userWrapperSchema })
  async login(
    @Body({ schema: loginRequestSchema }) body: LoginRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: UserResponse }> {
    const { user, accessToken, refreshToken } = await this.auth.login(body.login, body.password);
    this.setCookies(req, res, accessToken, refreshToken);
    return { user: toUserResponse(user) };
  }

  @Post('register')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ standardSchema: userWrapperSchema })
  async register(
    @Body({ schema: registerRequestSchema }) body: RegisterRequest,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: UserResponse }> {
    const { user, accessToken, refreshToken } = await this.auth.register(
      body.login,
      body.password,
      body.invitation_token,
    );
    this.setCookies(req, res, accessToken, refreshToken);
    return { user: toUserResponse(user) };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ standardSchema: userWrapperSchema })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: UserResponse }> {
    const token: string | undefined = req.cookies?.[REFRESH_TOKEN_COOKIE];
    if (!token) {
      throw new ApiException(401, 'MISSING_REFRESH_TOKEN', 'missing refresh token');
    }
    try {
      const { user, accessToken, refreshToken } = await this.auth.fullRefresh(token);
      this.setCookies(req, res, accessToken, refreshToken);
      return { user: toUserResponse(user) };
    } catch (error) {
      // Expired token: clear the cookie so the client stops sending it (Go parity)
      if (error instanceof ApiException && (error.getResponse() as { code?: string }).code === 'REFRESH_TOKEN_EXPIRED') {
        clearAuthCookies(res);
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    await this.auth.logout(req.cookies?.[REFRESH_TOKEN_COOKIE]);
    clearAuthCookies(res);
  }

  @Get('user')
  @UseGuards(OptionalAuthGuard)
  @ApiOkResponse({ standardSchema: userWrapperSchema })
  async getCurrentUser(@Req() req: Request): Promise<{ user: UserResponse | null }> {
    const user = req.user;
    return { user: user ? toUserResponse(user) : null };
  }

  @Patch('user')
  @UseGuards(AuthGuard)
  @ApiOkResponse({ standardSchema: userWrapperSchema })
  async updateProfile(
    @Req() req: Request,
    @Body({ schema: updateProfileRequestSchema }) body: UpdateProfileRequest,
  ): Promise<{ user: UserResponse }> {
    const user = await this.auth.updateProfile(this.requireUser(req), {
      fullName: body.full_name,
      birthDate: body.birth_date,
      location: body.location,
      avatarUrl: body.avatar_url,
      about: body.about,
    });
    return { user: toUserResponse(user) };
  }

  @Delete('user')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AuthGuard)
  async deleteUser(@Req() req: Request, @Query('login') targetLogin?: string): Promise<void> {
    const login = targetLogin?.trim() ?? '';
    if (login.length > 100) {
      throw new ApiException(400, 'VALIDATION_ERROR', 'Validation failed', [
        { field: 'login', message: 'login query too long' },
      ]);
    }
    await this.auth.deleteUser(this.requireUser(req), login);
  }

  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AuthGuard)
  async changePassword(
    @Req() req: Request,
    @Body({ schema: changePasswordRequestSchema }) body: ChangePasswordRequest,
  ): Promise<void> {
    await this.auth.changePassword(this.requireUser(req), body.current_password, body.new_password);
  }

  @Post('roles')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  async updateRoles(
    @Req() req: Request,
    @Body({ schema: updateRolesRequestSchema }) body: UpdateRolesRequest,
  ): Promise<void> {
    await this.auth.updateRoles(this.requireUser(req), body.login, body.roles);
  }

  @Post('invite')
  @HttpCode(200)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  @ApiOkResponse({ standardSchema: createInviteResponseSchema })
  async createInvite(@Req() req: Request) {
    return this.auth.createInviteToken(this.requireUser(req));
  }

  private setCookies(req: Request, res: Response, accessToken: string, refreshToken: string): void {
    setAuthCookies(req, res, accessToken, refreshToken, this.config.tokenExpiry, this.config.refreshExpiry);
  }

  /** ID of the authenticated user; guarded routes guarantee it, but the
   * request type still allows undefined. */
  private requireUser(req: Request): string {
    if (!req.user) {
      throw new ApiException(401, 'NOT_AUTHENTICATED', 'not authenticated');
    }
    return req.user.id;
  }
}