import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { dataSourceOptions } from '@jellyblog/database';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  // Migrations are applied explicitly via `npm run db:migrate`, not on server start
  imports: [TypeOrmModule.forRoot(dataSourceOptions)],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}