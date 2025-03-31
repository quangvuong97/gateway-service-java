import { resolve } from 'path';

import { Module, RequestMethod } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';

import { RequestInterceptor } from './interceptor/requestInterceptor.filter';
import { MiddlewareModule } from './middleware/middleware.module';
import { HealthModule } from './modules/healthCheck/health.module';
import { SocketModule } from './socket/socket.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      envFilePath: ['.env', `.env.${process.env.NODE_ENV || 'development'}`],
      load: [() => import(resolve(`config.${process.env.NODE_ENV || 'local'}.json`))],
      isGlobal: true,
    }),
    MiddlewareModule.forRoot({
      excludePaths: [
        { path: 'healthz', method: RequestMethod.GET },
        { path: 'auth-service/v1/auth/session', method: RequestMethod.GET },
        { path: 'auth-service/v1/auth/login', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/mobile/login', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/token', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/forgot-password', method: RequestMethod.POST },

        // docs library-service
        { path: 'library-service/api', method: RequestMethod.GET },
        'library-service/api/(.*)',

        // docs auth-service
        { path: 'auth-service/api', method: RequestMethod.GET },
        'auth-service/api/(.*)',

        // docs user-service
        { path: 'user-service/api', method: RequestMethod.GET },
        'user-service/api/(.*)',

        // docs storage-service
        { path: 'storage-service/api', method: RequestMethod.GET },
        'storage-service/api/(.*)',

        // docs action-log-service
        { path: 'action-log-service/api', method: RequestMethod.GET },
        'action-log-service/api/(.*)',
      ],
    }),
    SocketModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestInterceptor,
    },
  ],
})
export class AppModule {}
