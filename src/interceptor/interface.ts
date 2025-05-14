import { ClientType } from 'src/shared/modules/jwt/jwt.type';

export class AuthContext {
  userId: string;

  provider: string;

  authorities: string[];

  clientType: string;

  constructor(userId: string, provider: string, authorities: string[], clientType: ClientType) {
    this.userId = userId;
    this.provider = provider;
    this.authorities = authorities;
    this.clientType = clientType;
  }
}
