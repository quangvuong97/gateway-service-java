import { AsyncLocalStorage } from 'async_hooks';

import { HttpService } from '@nestjs/axios';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosInstance } from 'axios';
import { CHeaderFields, EEnvConfig } from 'src/common/constants';
import { AuthContext } from 'src/interceptor/interface';

import { AXIOS_PROVIDER } from './types';
/**
 * đây là con gateway: sẽ ko phát sinh nghiệp vụ nào ở đây
 * => tất cả api được chuyển tiếp đi từ đây sẽ sử dụng CLIENT_USERNAME, CLIENT_PASSWORD
 */
@Injectable()
export class InternalHttpService extends HttpService {
  constructor(
    @Inject(AXIOS_PROVIDER.INTERNAL) override instance: AxiosInstance,
    private readonly configService: ConfigService,
    private readonly als: AsyncLocalStorage<AuthContext>,
  ) {
    super(instance);
    instance.interceptors.request.use((config) => {
      if (config.params) {
        Object.keys(config.params).forEach((param) => {
          if (Array.isArray(config.params[param])) {
            config.params[param] = config.params[param].join(',');
          }
        });
      }

      const clientUsername = this.configService.get(EEnvConfig.CLIENT_USERNAME);
      const clientPassword = this.configService.get(EEnvConfig.CLIENT_PASSWORD);
      const authContext = this.als.getStore();

      config.headers[CHeaderFields.AUTHORIZATION] =
        `Basic ${Buffer.from(`${clientUsername}:${clientPassword}`).toString('base64')}`;
      if (!authContext) {
        return config;
      }
      config.headers[CHeaderFields.USER_ID] = authContext.userId;
      config.headers[CHeaderFields.AUTHORITIES] = config.headers[CHeaderFields.AUTHORITIES]
        ? config.headers[CHeaderFields.AUTHORITIES]
        : authContext.authorities;
      config.headers[CHeaderFields.SESSION_ID] = authContext.sessionId;

      return config;
    });
  }
}
