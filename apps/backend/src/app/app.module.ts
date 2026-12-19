import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSourceOptions } from '@jellyblog/database';
import type { MiddlewareConsumer, NestModule } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { ApiException, type FieldError } from '../common/api-exception';
import { AuthModule } from '../modules/auth/auth.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { HealthModule } from '../modules/health/health.module';
import { PostsModule } from '../modules/posts/posts.module';
import { S3ConfigModule } from '../modules/s3-config/s3-config.module';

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
    TypeOrmModule.forRoot(dataSourceOptions),
    AuthModule,
    HealthModule,
    PostsModule,
    S3ConfigModule,
  ],
  controllers: [AppController],
  providers: [AppService, {provide: APP_PIPE, useValue: validationPipe}],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(cookieParser()).forRoutes('*');
  }
}