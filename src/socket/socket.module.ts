import { Module } from '@nestjs/common';
import { AsyncLocalStorageModule } from 'src/shared/modules/asyncLocalStorage/AsyncLocalStorageModule';
import { AuthClientApiModule } from 'src/shared/modules/authClientApi/authClient.api.module';

import { SocketProvider } from './socket.provider';

@Module({
  imports: [AuthClientApiModule, AsyncLocalStorageModule],
  providers: [SocketProvider],
  exports: [SocketProvider],
})
export class SocketModule {}
