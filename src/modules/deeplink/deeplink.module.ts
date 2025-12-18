import { Module } from '@nestjs/common';

import { DeeplinkController } from './deeplink.controller';
import { DeeplinkService } from './deeplink.service';
import { FilterTrackingParamsInterceptor } from './interceptors/filter-tracking-params.interceptor';

@Module({
  controllers: [DeeplinkController],
  providers: [DeeplinkService, FilterTrackingParamsInterceptor],
})
export class DeeplinkModule {}
