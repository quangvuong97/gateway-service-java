import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable, map } from 'rxjs';
import { SuccessResponse } from 'src/common/exceptions/successRequest.response';

@Injectable()
export class RequestInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    // Code to run before handling the event
    const logger = new Logger();
    const request = context.switchToHttp().getRequest();
    logger.log({
      message: `${request.method} ${request.originalUrl}`,
      payload: JSON.stringify({ query: request.query, body: request.body, params: request.params }),
      context: context.getClass().name,
    });
    return next.handle().pipe(
      map((data) => {
        if (data instanceof SuccessResponse) return data;
        return new SuccessResponse({ data: data || null });
      }),
    );
  }
}
