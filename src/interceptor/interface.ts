import { ClientType } from 'src/shared/modules/jwt/jwt.type';

export class AuthContext {
  userId: string;

  provider: string;

  authorities: string[];

  clientType: string;

  deviceId: string;

  sessionId: string;

  constructor(
    userId: string,
    provider: string,
    authorities: string[],
    clientType: ClientType,
    deviceId: string,
    sessionId: string,
  ) {
    this.userId = userId;
    this.provider = provider;
    this.authorities = authorities;
    this.clientType = clientType;
    this.deviceId = deviceId;
    this.sessionId = sessionId;
  }
}
