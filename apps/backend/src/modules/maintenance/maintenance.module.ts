import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { MaintenanceController } from './maintenance.controller';
import { DumpDatabaseService } from './dump-database.service';

@Module({
  imports: [AuthModule],
  controllers: [MaintenanceController],
  providers: [DumpDatabaseService],
})
export class MaintenanceModule {}
