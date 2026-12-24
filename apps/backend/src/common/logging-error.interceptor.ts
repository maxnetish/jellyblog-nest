import { type CallHandler, type ExecutionContext, HttpException, Injectable, type NestInterceptor } from '@nestjs/common';
import { InjectPinoLogger, type PinoLogger } from 'nestjs-pino';
import { type Observable, catchError, throwError } from 'rxjs';

/**
 * Logs server errors (5xx) with their stack; 4xx are covered by the access log.
 * The error is rethrown, so the response is produced by the regular filters.
 */
@Injectable()
export class LoggingErrorInterceptor implements NestInterceptor {
  constructor(
    @InjectPinoLogger('LoggingErrorInterceptor')
    private readonly logger: PinoLogger,
  ) {}

  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      catchError((error: unknown) => {
        if (!(error instanceof HttpException) || error.getStatus() >= 500) {
          this.logger.error({ err: error }, 'request failed');
        }
        return throwError(() => error);
      }),
    );
  }
}
