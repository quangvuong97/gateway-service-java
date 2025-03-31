import { Inject, MiddlewareConsumer, Module, NestModule, DynamicModule } from '@nestjs/common';
import { RouteInfo } from '@nestjs/common/interfaces';
import { ClientsModule } from '@nestjs/microservices';
import { createKafkaClientModule } from 'src/common/utils/kafka.utils';
import { AsyncLocalStorageModule } from 'src/shared/modules/asyncLocalStorage/AsyncLocalStorageModule';
import { AuthClientApiModule } from 'src/shared/modules/authClientApi/authClient.api.module';
import { HttpServiceModule } from 'src/shared/modules/httpService/httpService.module';

import { AuthMiddleware } from './authMiddleware';
import { ProxyMiddleware } from './proxyMiddleware';

export interface MiddlewareModuleOptions {
  excludePaths?: (string | RouteInfo)[];
}

export const MIDDLEWARE_MODULE_OPTIONS_PROVIDER = 'MIDDLEWARE_MODULE_OPTIONS_PROVIDER';

@Module({
  imports: [
    AsyncLocalStorageModule,
    AuthClientApiModule,
    HttpServiceModule,
    ClientsModule.registerAsync([createKafkaClientModule()]),
  ],
  controllers: [],
  providers: [
    {
      provide: MIDDLEWARE_MODULE_OPTIONS_PROVIDER,
      useValue: {},
    },
  ],
  exports: [],
})
export class MiddlewareModule implements NestModule {
  constructor(@Inject(MIDDLEWARE_MODULE_OPTIONS_PROVIDER) private middlewareModuleOptions: MiddlewareModuleOptions) {}

  static forRoot(options: MiddlewareModuleOptions): DynamicModule {
    return {
      module: MiddlewareModule,
      providers: [
        {
          provide: MIDDLEWARE_MODULE_OPTIONS_PROVIDER,
          useValue: options,
        },
      ],
      exports: [],
      imports: [
        AsyncLocalStorageModule,
        AuthClientApiModule,
        HttpServiceModule,
        ClientsModule.registerAsync([createKafkaClientModule()]),
      ],
    };
  }

  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(AuthMiddleware)
      .exclude(...this.middlewareModuleOptions.excludePaths)
      .forRoutes('*');

    consumer.apply(ProxyMiddleware).forRoutes('*');
  }
}
