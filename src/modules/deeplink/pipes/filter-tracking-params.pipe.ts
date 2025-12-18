import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';
import { TRACKING_PARAMS } from '../constants/tracking-params.constant';

/**
 * Pipe to filter out tracking parameters (Zalo, UTM, etc.) from query parameters
 * This is a secondary defense layer (primary is the interceptor)
 * Note: Interceptor already filters req.query, but this ensures @Query() decorator
 * receives clean data even if interceptor is bypassed
 */
@Injectable()
export class FilterTrackingParamsPipe implements PipeTransform {
  private readonly lowerTrackingParams = TRACKING_PARAMS.map((p) => p.toLowerCase());

  transform(value: unknown, metadata: ArgumentMetadata) {
    if (metadata.type !== 'query' || !value || typeof value !== 'object') {
      return value;
    }

    // Create a new object without tracking parameters (case-insensitive)
    const filtered: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([key, val]) => {
      if (!this.lowerTrackingParams.includes(key.toLowerCase())) {
        filtered[key] = val;
      }
    });

    return filtered;
  }
}
