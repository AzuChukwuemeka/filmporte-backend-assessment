import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { ApiErrorDto, ApiErrorBody } from '../dto/api-error.dto';
import { ErrorCode } from '../enums/error-code.enum';

interface ValidationErrorPayload {
  message: string[];
}

interface CodedErrorPayload {
  code: string;
  message: string;
}

function isValidationErrorPayload(
  payload: unknown,
): payload is ValidationErrorPayload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    Array.isArray((payload as Record<string, unknown>).message)
  );
}

function isCodedErrorPayload(payload: unknown): payload is CodedErrorPayload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    typeof (payload as Record<string, unknown>).code === 'string' &&
    typeof (payload as Record<string, unknown>).message === 'string'
  );
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    const { status, body } = this.resolve(exception);

    if (status >= 500) {
      const error = exception instanceof Error ? exception : undefined;
      this.logger.error(
        `Unhandled exception: ${error?.message ?? 'unknown error'}`,
        error?.stack,
      );
    }

    response.status(status).json(new ApiErrorDto(body));
  }

  private resolve(exception: unknown): { status: number; body: ApiErrorBody } {
    // Our own AppException subclasses and any HttpException carrying { code, message }
    if (exception instanceof HttpException) {
      const status: number = exception.getStatus();
      const payload: unknown = exception.getResponse();

      // class-validator ValidationPipe failures land here: { message: string[], ... }
      if (isValidationErrorPayload(payload)) {
        const details = payload.message.map((message) => ({ message }));
        return {
          status,
          body: {
            code: ErrorCode.VALIDATION_ERROR,
            message: 'Validation failed',
            details,
          },
        };
      }

      if (isCodedErrorPayload(payload)) {
        return {
          status,
          body: { code: payload.code, message: payload.message },
        };
      }

      const message = typeof payload === 'string' ? payload : exception.message;
      return { status, body: { code: this.codeForStatus(status), message } };
    }

    // Unique constraint violations etc. that slip past service-layer pre-checks
    if (exception instanceof QueryFailedError) {
      return {
        status: HttpStatus.CONFLICT,
        body: {
          code: ErrorCode.CONFLICT,
          message: 'This record already exists',
        },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        code: ErrorCode.INTERNAL_SERVER_ERROR,
        message: 'An unexpected error occurred',
      },
    };
  }

  private codeForStatus(status: number): string {
    const map: Record<number, string> = {
      [HttpStatus.BAD_REQUEST]: ErrorCode.VALIDATION_ERROR,
      [HttpStatus.UNAUTHORIZED]: ErrorCode.UNAUTHORIZED,
      [HttpStatus.FORBIDDEN]: ErrorCode.FORBIDDEN,
      [HttpStatus.NOT_FOUND]: ErrorCode.NOT_FOUND,
      [HttpStatus.CONFLICT]: ErrorCode.CONFLICT,
      [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.RATE_LIMITED,
    };

    if (map[status]) {
      return map[status];
    }
    // Any other 4xx without a specific mapping is still a client error, not
    // a server fault - only genuinely unmapped 5xx should read as INTERNAL_SERVER_ERROR.
    return status < 500
      ? ErrorCode.VALIDATION_ERROR
      : ErrorCode.INTERNAL_SERVER_ERROR;
  }
}
