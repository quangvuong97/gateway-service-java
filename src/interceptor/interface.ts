import { AuthenticateResponse } from 'src/shared/modules/authClientApi/authClient.response';

export class AuthContext {
  userId: string;

  authorities: string[];

  constructor(tokenResponse: AuthenticateResponse) {
    this.userId = tokenResponse.userId;
    this.authorities = tokenResponse.authorities;
  }
}
