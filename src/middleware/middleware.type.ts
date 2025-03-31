import { RequestMethod } from '@nestjs/common';

export enum EActionLogType {
  VIEW = 1,
  INSERT = 2,
  UPDATE = 3,
  DELETE = 4,
}

export interface IActionLogPayload {
  path: string;
  method: RequestMethod;
  actionLogType: EActionLogType;
  userAgent: string;
  // ipAddress: string;
  userId: string;
  requestData: unknown;
  timestamp: number;
  data: unknown;
}
