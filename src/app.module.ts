import { resolve } from 'path';

import { Module, RequestMethod } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';

import { RequestInterceptor } from './interceptor/requestInterceptor.filter';
import { MiddlewareModule } from './middleware/middleware.module';
import { DeeplinkModule } from './modules/deeplink/deeplink.module';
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
        { path: 'auth-service/v1/auth/app/sign-up', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/app/sign-in', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/app/social', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/app/guest', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/recruiter/sign-in', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/admin/sign-in', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/verify-otp/account', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/verify-otp/forgot-password', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/verify-otp', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/reset-password', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/resend-otp', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/forgot-password', method: RequestMethod.POST },
        { path: 'auth-service/v1/auth/refresh-token', method: RequestMethod.POST },
        { path: 'dl/challenge/:challengeSessionId', method: RequestMethod.GET },
        { path: 'dl/share', method: RequestMethod.GET },

        // GET /s/:code → link notification, proxy sang notification-service/v1/dl/:code (bypass auth)
        { path: 's/:code', method: RequestMethod.GET },

        // docs auth-service
        { path: 'auth-service/api', method: RequestMethod.GET },
        'auth-service/api/(.*)',

        // docs user-service
        { path: 'user-service/api', method: RequestMethod.GET },
        'user-service/api/(.*)',

        // docs content-service
        { path: 'content-service/api', method: RequestMethod.GET },
        'content-service/api/(.*)',

        // docs storage-service
        { path: 'storage-service/api', method: RequestMethod.GET },
        'storage-service/api/(.*)',

        // docs notification-service
        { path: 'notification-service/api', method: RequestMethod.GET },
        'notification-service/api/(.*)',

        // docs challenge-service
        { path: 'challenge-service/api', method: RequestMethod.GET },
        'challenge-service/api/(.*)',
      ],
    }),
    SocketModule,
    HealthModule,
    DeeplinkModule,
  ],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: RequestInterceptor,
    },
  ],
})
export class AppModule {}
