export enum ClientType {
  APP = 'app',
  CMS = 'cms',
  RECRUITER = 'recruiter',
}

export interface TokenPayloadData {
  userId: string;
  provider: string;
  authorities: string[];
  clientType: ClientType;
}
