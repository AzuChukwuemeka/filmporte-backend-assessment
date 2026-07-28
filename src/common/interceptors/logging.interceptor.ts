import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { User } from '../../modules/users/entities/user.entity';

interface RequestWithUser extends Request {
  user?: User;
}

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const httpContext = context.switchToHttp();
    const request = httpContext.getRequest<RequestWithUser>();
    const response = httpContext.getResponse<Response>();
    const { method, originalUrl } = request;
    const start = Date.now();

    return next.handle().pipe(
      tap({
        next: () =>
          this.log(
            method,
            originalUrl,
            response.statusCode,
            start,
            request.user,
          ),
        error: (err: unknown) => {
          // Status may not be set yet when the error is thrown - the exception
          // filter sets it after this interceptor's error handler runs, so fall
          // back to the exception's own status if the response hasn't reflected it.
          const status =
            response.statusCode && response.statusCode !== 200
              ? response.statusCode
              : this.extractStatus(err);
          this.log(method, originalUrl, status, start, request.user);
        },
      }),
    );
  }

  private extractStatus(err: unknown): number {
    if (typeof err === 'object' && err !== null && 'status' in err) {
      const status = err.status;
      if (typeof status === 'number') {
        return status;
      }
    }
    return 500;
  }

  private log(
    method: string,
    url: string,
    status: number,
    start: number,
    user?: User,
  ): void {
    const durationMs = Date.now() - start;
    const actor = user ? `${user.role}:${user.id}` : 'anonymous';
    this.logger.log(
      `${method} ${url} ${status} +${durationMs}ms actor=${actor}`,
    );
  }
}
