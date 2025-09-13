import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { EEnvConfig } from 'src/common/constants';

import { InternalHttpService } from '../httpService/internalHttpService';
import { ResponseWrapper } from '../httpService/types';
import { ClientType } from '../jwt/jwt.type';
import { ErrorConfig } from 'src/common/exceptions/errorConfig';

@Injectable()
export class UserClientApi {
  private readonly dnsUserService: string;

  constructor(
    private readonly internalHttpService: InternalHttpService,
    private readonly configService: ConfigService,
  ) {
    this.dnsUserService = configService.get(EEnvConfig.DNS_USER_SERVICE);
    if (!this.dnsUserService) {
      Logger.error('Không lấy được thông tin khởi tạo user-service');
    }
  }

  async getPermissionsByUserIdAndClientType(userId: string, clientType: ClientType): Promise<string[]> {
    try {
      const response = await firstValueFrom(
        this.internalHttpService.get<ResponseWrapper<string[]>>(
          new URL('v1/users/internal/permissions', this.dnsUserService).href,
          { params: { userId, clientType } },
        ),
      );
      return response.data.data;
    } catch (error) {
      Logger.error('Xảy ra lỗi khi lấy thông tin quyền của người dùng:', error);
      throw new BadRequestException(ErrorConfig.USER_NOT_FOUND);
    }
  }

  async verifySessionByDeviceId(deviceId: string, userId: string, userAgent: string): Promise<{ id: string }> {
    try {
      const response = await firstValueFrom(
        this.internalHttpService.get<ResponseWrapper<{ id: string }>>(
          new URL(`v1/sessions/${deviceId}/verify`, this.dnsUserService).href,
          { params: { userId, userAgent } },
        ),
      );
      return response.data.data;
    } catch (error) {
      throw new BadRequestException(ErrorConfig.TOKEN_INVALID);
    }
  }
}
