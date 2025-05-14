import { Module } from '@nestjs/common';

import { HttpServiceModule } from '../httpService/httpService.module';

import { UserClientApi } from './userClient.api';

@Module({
  imports: [HttpServiceModule],
  providers: [UserClientApi],
  exports: [UserClientApi],
})
export class UserClientApiModule {}
