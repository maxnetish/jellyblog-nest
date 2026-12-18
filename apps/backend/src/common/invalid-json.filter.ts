import { BadRequestException, Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { ApiException } from './api-exception';

/**
 * Malformed JSON bodies arrive as SyntaxError from body-parser, which Nest
 * maps to BadRequestException with the original error as `cause`. The Go
 * backend answers them with the API error contract (400 INVALID_JSON), so we
 * translate here and leave every other BadRequestException untouched.
 */
@Catch(BadRequestException)
export class InvalidJsonFilter implements ExceptionFilter {
  catch(exception: BadRequestException, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    // Nest's HttpException does not expose Error#getCause, only the raw property
    if ((exception as { cause?: unknown }).cause instanceof SyntaxError) {
      response
        .status(400)
        .json(new ApiException(400, 'INVALID_JSON', 'invalid JSON body').getResponse());
      return;
    }
    response.status(exception.getStatus()).json(exception.getResponse());
  }
}