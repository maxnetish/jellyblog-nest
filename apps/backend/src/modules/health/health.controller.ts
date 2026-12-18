import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService, MemoryHealthIndicator, TypeOrmHealthIndicator } from '@nestjs/terminus';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly typeOrmHealthIndicator: TypeOrmHealthIndicator,
    private readonly memoryHealthIndicator: MemoryHealthIndicator,
  ) {
  }

  /**
   * /api/health
   *
   * @returns Объект вида
   * ````json
   * {
   *   "status": "ok",
   *   "info": {
   *     "database": {
   *       "status": "up",
   *       "responseTime": 12
   *     }
   *   },
   *   "error": {},
   *   "details": {
   *     "database": {
   *       "status": "up",
   *       "responseTime": 12
   *     }
   *   }
   * }
   * ````
   */
  @Get('')
  @HealthCheck()
  check() {
    return this.health.check([
      () => this.typeOrmHealthIndicator.pingCheck('database').withTimeout('1s'),
      () => this.memoryHealthIndicator.checkRSS('mem_rss', '1000mb'),
    ]);
  }
}
