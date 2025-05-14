import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { ErrorConfig } from 'src/common/exceptions/errorConfig';
import { ClientType, TokenPayloadData } from './jwt.type';

@Injectable()
export class JwtService {
  private readonly publicKey: string;

  constructor(private readonly configService: ConfigService) {
    this.publicKey = this.configService.get('PUBLIC_KEY').replace(/\\n/g, '\n');
  }

  private validateTokenFormat(token: string): boolean {
    const parts = token.split('.');
    if (parts.length !== 3) {
      Logger.error(`Invalid token format: expected 3 parts, got ${parts.length}`);
      return false;
    }
    return true;
  }

  async verifyToken(token: string): Promise<TokenPayloadData> {
    try {
      // Validate token format
      if (!this.validateTokenFormat(token)) {
        throw new UnauthorizedException(ErrorConfig.TOKEN_INVALID);
      }

      // Verify token with jsonwebtoken
      const decoded = jwt.verify(token, this.publicKey, {
        algorithms: ['RS256'],
        complete: true,
        ignoreExpiration: false,
        maxAge: '30m',
      }) as jwt.Jwt & {
        payload: {
          sub: string;
          provider: string;
          authorities: string[];
          aud: ClientType;
          exp: number;
          iat: number;
        };
      };

      return {
        userId: decoded.payload.sub,
        provider: decoded.payload.provider,
        authorities: decoded.payload.authorities,
        clientType: decoded.payload.aud,
      } as TokenPayloadData;
    } catch (error) {
      Logger.error(`Token verification failed: ${error.message}`);
      if (error instanceof jwt.TokenExpiredError) {
        throw new UnauthorizedException('Token has expired');
      }
      if (error instanceof jwt.JsonWebTokenError) {
        throw new UnauthorizedException('Invalid token');
      }
      throw new UnauthorizedException(ErrorConfig.TOKEN_INVALID);
    }
  }
}
