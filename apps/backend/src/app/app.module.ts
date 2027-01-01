import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSourceOptions } from '@jellyblog/database';
import type { MiddlewareConsumer, NestModule } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { LoggerModule } from 'nestjs-pino';
import { ApiException, type FieldError } from '../common/api-exception';
import { createRequestLoggingParams } from '../common/logging';
import { LoggingErrorInterceptor } from '../common/logging-error.interceptor';
import { AuthModule } from '../modules/auth/auth.module';
import { HealthModule } from '../modules/health/health.module';
import { PostsModule } from '../modules/posts/posts.module';
import { S3ConfigModule } from '../modules/s3-config/s3-config.module';
import { MaintenanceModule } from '../modules/maintenance/maintenance.module';

const validationPipe = new StandardSchemaValidationPipe({
  exceptionFactory: (issues) =>
    new ApiException(
      400,
      'VALIDATION_ERROR',
      'Validation failed',
      issues.map((issue): FieldError => (
        {
          field: issue.path?.map(String).join('.') ?? '',
          message: issue.message,
        }
      )),
    ),
});

@Module({
  // Migrations are applied explicitly via `npm run db:migrate`, not on server start
  imports: [
    // Structured request/access log (pino) for every request
    LoggerModule.forRoot(createRequestLoggingParams()),
    TypeOrmModule.forRoot(dataSourceOptions),
    AuthModule,
    HealthModule,
    PostsModule,
    S3ConfigModule,
    MaintenanceModule,
  ],
  providers: [
    { provide: APP_PIPE, useValue: validationPipe },
    { provide: APP_INTERCEPTOR, useClass: LoggingErrorInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(cookieParser()).forRoutes('*');
  }
}