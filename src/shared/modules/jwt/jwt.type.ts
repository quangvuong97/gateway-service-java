export interface TokenPayloadData {
  userId: string;
  provider: string;
  authorities: string[];
  clientType: string; // mobile, cms
}
