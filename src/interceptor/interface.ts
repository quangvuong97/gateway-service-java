import { TokenPayloadData } from 'src/shared/modules/jwt/jwt.type';

export class AuthContext {
  userId: string;

  provider: string;

  authorities: string[];

  clientType: string;

  constructor(tokenResponse: TokenPayloadData) {
    this.userId = tokenResponse.userId;
    this.provider = tokenResponse.provider;
    this.authorities = tokenResponse.authorities;
    this.clientType = tokenResponse.clientType;
  }
}
