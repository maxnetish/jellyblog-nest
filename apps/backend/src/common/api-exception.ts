import { HttpException } from '@nestjs/common';

export interface FieldError {
  field: string;
  message: string;
}

/**
 * API error in the jellyblog error contract: { error, code, details? }.
 * Thrown as-is; Nest serializes the object response verbatim.
 */
export class ApiException extends HttpException {
  constructor(status: number, code: string, error: string, details?: FieldError[]) {
    super(details?.length ? { error, code, details } : { error, code }, status);
  }
}