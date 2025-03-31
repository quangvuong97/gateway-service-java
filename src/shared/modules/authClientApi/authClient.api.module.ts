import { Module } from '@nestjs/common';

import { HttpServiceModule } from '../httpService/httpService.module';

import { AuthClientApi } from './authClient.api';

@Module({
  imports: [HttpServiceModule],
  providers: [AuthClientApi],
  exports: [AuthClientApi],
})
export class AuthClientApiModule {}
