import { Controller, Get, Logger, Res, UseGuards } from '@nestjs/common';
import { DumpDatabaseService } from './dump-database.service';
import { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { AuthGuard } from '../auth/auth.guard';

@ApiTags('maintenance')
@Controller('maintenance')
@UseGuards(AuthGuard, RolesGuard)
export class MaintenanceController {
  constructor(
    private readonly dumpDatabaseService: DumpDatabaseService,
  ) {
  }

  private readonly logger = new Logger(MaintenanceController.name);

  @Get('dump')
  @Roles('admin')
  downloadDump(@Res() res: Response) {
    const filename = this.dumpDatabaseService.suggestFileName();

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename=${filename}`);

    const dumpProc = this.dumpDatabaseService.spawnDump();

    dumpProc.stdout.pipe(res);

    let stdErrCombined = '';
    dumpProc.stderr.on('data', (errChunk) => {
      stdErrCombined += errChunk.toString();
    });
    dumpProc.on('error', (errEvent) => {
      // Если заголовки еще не ушли
      if (!res.headersSent) {
        res
          .status(500)
          .json({
            message: 'Failed to run pg_dump',
            error: errEvent.message,
          });
      }
    });

    dumpProc.on('close', (closeEvent) => {
      if (closeEvent !== 0) {
        // Если код ошибки из процесса
        this.logger.error(`pg_dump exited with code ${closeEvent}: ${stdErrCombined}`);
        if (!res.headersSent) {
          // Если заголовки еще не ушли - посылаем статус 500
          res.status(500).json({
            message: 'Dump failed',
          });
        } else {
          // Если заголовки уже отправлены, придется оборвать ответ
          res.end();
        }
      }
    });

    // Если запрос оборван (коиент отменил запрос),
    // надо прибить процесс дампа
    res.on('close', () => {
      if(!dumpProc.killed) {
        dumpProc.kill('SIGTERM');
      }
    });

  }
}