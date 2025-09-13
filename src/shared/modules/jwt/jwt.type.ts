export enum ClientType {
  APP = 'app',
  CMS = 'cms',
  RECRUITER = 'recruiter',
}

export interface TokenPayloadData {
  userId: string;
  deviceId: string;
  provider: string;
  authorities: string[];
  clientType: ClientType;
}

export interface TokenPayloadRaw {
  payload: {
    sub: string;
    provider: string;
    authorities: string[];
    aud: ClientType;
    deviceId: string;
    exp: number;
    iat: number;
  };
}
