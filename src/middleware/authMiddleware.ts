import { AsyncLocalStorage } from 'async_hooks';

import { Injectable, Logger, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { CHeaderFields } from 'src/common/constants';

import { ErrorConfig } from '../common/exceptions/errorConfig';
import { AuthContext } from '../interceptor/interface';
import { JwtService } from '../shared/modules/jwt/jwt.service';
import { UserClientApi } from 'src/shared/modules/userClientApi/userClient.api';
import { ClientType } from 'src/shared/modules/jwt/jwt.type';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  private readonly BEARER_PREFIX = 'Bearer ';

  private readonly BASIC_PREFIX = 'Basic ';

  /** GET /:code → proxy sang notification-service/v1/dl/:code, không cần auth. Trừ path reserved. */
  private static readonly NOTIFICATION_CODE_RESERVED = new Set([
    'healthz',
    'dl',
    'auth-service',
    'user-service',
    'content-service',
    'storage-service',
    'notification-service',
    'challenge-service',
  ]);

  constructor(
    private readonly als: AsyncLocalStorage<AuthContext>,
    private readonly jwtService: JwtService,
    private readonly userClientApi: UserClientApi,
  ) {}

  private extractTokenFromHeader(request: Request): string {
    const token = request.get(CHeaderFields.AUTHORIZATION);
    if (!token) {
      throw new UnauthorizedException(ErrorConfig.TOKEN_REQUIRED);
    }
    return token.replace(this.BEARER_PREFIX, '');
  }

  // private setBasicAuthHeader(request: Request): void {
  //   delete request.headers[CHeaderFields.AUTHORIZATION];
  //   request.headers[CHeaderFields.AUTHORIZATION] =
  //     `${this.BASIC_PREFIX}${Buffer.from(`${EEnvConfig.CLIENT_USERNAME}:${EEnvConfig.CLIENT_PASSWORD}`).toString('base64')}`;
  // }

  /** GET /:code (trừ reserved) → không cần auth. */
  private isNotificationServiceCodeLink(req: Request): boolean {
    if (req.method !== 'GET') return false;
    const pathname = (req.originalUrl ?? req.url ?? req.path ?? '').split('?')[0];
    const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
    const singleSegment = normalized.match(/^\/([^/]+)$/);
    return !!singleSegment && !AuthMiddleware.NOTIFICATION_CODE_RESERVED.has(singleSegment[1]);
  }

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    if (this.isNotificationServiceCodeLink(req)) {
      return next();
    }

    const token = this.extractTokenFromHeader(req);

    try {
      const { userId, authorities, provider, clientType, deviceId } = await this.jwtService.verifyToken(token);
      // this.setBasicAuthHeader(req);
      const permissions =
        clientType === ClientType.CMS
          ? await this.userClientApi.getPermissionsByUserIdAndClientType(userId, clientType)
          : authorities;

      const authContext = new AuthContext(userId, provider, permissions, clientType, deviceId);

      this.als.run(authContext, () => {
        next();
      });
    } catch (error) {
      Logger.error({
        message: 'Error verifying token',
        error: error.message,
        stack: error.stack,
      });
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      throw new UnauthorizedException(ErrorConfig.TOKEN_INVALID);
    }
    return undefined;
  }
}
