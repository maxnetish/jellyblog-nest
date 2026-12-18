import { Global, Module } from '@nestjs/common';
import { AUTH_CONFIG, authConfigFactory } from './auth-config';

/** Global so JwtModule.registerAsync can inject AUTH_CONFIG. */
@Global()
@Module({
  providers: [{ provide: AUTH_CONFIG, useFactory: authConfigFactory }],
  exports: [AUTH_CONFIG],
})
export class AuthConfigModule {}