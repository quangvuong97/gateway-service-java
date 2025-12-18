import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { TRACKING_PARAMS } from '../constants/tracking-params.constant';

/**
 * Interceptor to filter tracking parameters from request query
 * This runs BEFORE the controller method and pipes, ensuring tracking params
 * are removed from req.query before ValidationPipe processes it
 */
@Injectable()
export class FilterTrackingParamsInterceptor implements NestInterceptor {
  private readonly lowerTrackingParams = TRACKING_PARAMS.map((p) => p.toLowerCase());

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();

    if (request.query && typeof request.query === 'object') {
      Object.keys(request.query).forEach((key) => {
        if (this.lowerTrackingParams.includes(key.toLowerCase())) {
          delete request.query[key];
        }
      });
    }

    return next.handle();
  }
}
