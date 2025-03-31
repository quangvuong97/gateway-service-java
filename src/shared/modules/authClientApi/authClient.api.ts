import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { EEnvConfig } from 'src/common/constants';

import { InternalHttpService } from '../httpService/internalHttpService';
import { ResponseWrapper } from '../httpService/types';

import { AuthenticateRequest } from './authClient.request';
import { AuthenticateResponse } from './authClient.response';

@Injectable()
export class AuthClientApi {
  private readonly dnsAuthService: string;

  constructor(
    private readonly internalHttpService: InternalHttpService,
    private readonly configService: ConfigService,
  ) {
    this.dnsAuthService = configService.get(EEnvConfig.DNS_AUTH_SERVICE);
    if (!this.dnsAuthService) {
      Logger.error('Không lấy được thông tin khởi tạo auth-service');
    }
  }

  async authenticate(request: AuthenticateRequest): Promise<AuthenticateResponse> {
    try {
      const token = request.token.replace('Bearer ', '');
      const response = await firstValueFrom(
        this.internalHttpService.post<ResponseWrapper<AuthenticateResponse>>(
          new URL('v1/auth/authenticate', this.dnsAuthService).href,
          { ...request, token },
        ),
      );
      return response.data.data;
    } catch (error) {
      Logger.error('Lỗi khi xác thực với auth-service:', error);
      throw error;
    }
  }
}
