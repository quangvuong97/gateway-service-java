import { AsyncLocalStorage } from 'async_hooks';

import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { CHeaderFields, EEnvConfig } from 'src/common/constants';
import { AuthClientApi } from 'src/shared/modules/authClientApi/authClient.api';

import { ErrorConfig } from '../common/exceptions/errorConfig';
import { AuthContext } from '../interceptor/interface';

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(
    private readonly als: AsyncLocalStorage<AuthContext>,
    private readonly authClientApi: AuthClientApi,
  ) {}

  async use(req: Request, res: Response, next: NextFunction) {
    const token = req.get(CHeaderFields.AUTHORIZATION);
    if (!token) throw new UnauthorizedException(ErrorConfig.TOKEN_REQUIRED);

    try {
      // Authenticate token:
      const response = await this.authClientApi.authenticate({ token });

      // Transform header Authorization thành Basic để verify internal:
      delete req.headers[CHeaderFields.AUTHORIZATION];
      req.headers[CHeaderFields.AUTHORIZATION] =
        `Basic ${Buffer.from(`${EEnvConfig.CLIENT_USERNAME}:${EEnvConfig.CLIENT_PASSWORD}`).toString('base64')}`;

      const authContext = new AuthContext({
        userId: response.userId,
        authorities: response.authorities,
      });

      this.als.run(authContext, () => {
        next();
      });
    } catch (error) {
      res.status(error.response?.status || 500).send(error.response?.data || error);
    }
  }
}
