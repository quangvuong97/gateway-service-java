import { Module } from '@nestjs/common';
import { AsyncLocalStorageModule } from 'src/shared/modules/asyncLocalStorage/AsyncLocalStorageModule';
import { JwtModule } from 'src/shared/modules/jwt/jwt.module';

import { SocketProvider } from './socket.provider';

@Module({
  imports: [JwtModule, AsyncLocalStorageModule],
  providers: [SocketProvider],
  exports: [SocketProvider],
})
export class SocketModule {}
