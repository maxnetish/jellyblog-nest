import { forwardRef, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InvitationToken, RefreshToken } from '@jellyblog/database';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { RefreshTokenRepository } from './refresh-token.repository';
import { InvitationTokenRepository } from './invitation-token.repository';
import { AUTH_CONFIG } from './auth-config';
import { AuthConfigModule } from './auth-config.module';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    AuthConfigModule,
    // Из-за циклической зависимости
    forwardRef(() => UsersModule),
    PassportModule,
    TypeOrmModule.forFeature([RefreshToken, InvitationToken]),
    JwtModule.registerAsync({
      inject: [AUTH_CONFIG],
      useFactory: (config) => ({
        secret: config.jwtSecret,
        signOptions: { expiresIn: config.tokenExpiry },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, RefreshTokenRepository, InvitationTokenRepository],
  // AuthGuard (used by other modules, e.g. UsersModule) depends on AuthService
  exports: [AuthService, RefreshTokenRepository],
})
export class AuthModule {}