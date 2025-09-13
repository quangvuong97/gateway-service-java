import { AsyncLocalStorage } from 'async_hooks';

import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { io, Socket as ClientSocket } from 'socket.io-client';
import { CHeaderFields, EJsonConfig } from 'src/common/constants';
import { AuthContext } from 'src/interceptor/interface';
import { JwtService } from 'src/shared/modules/jwt/jwt.service';
import { UserClientApi } from 'src/shared/modules/userClientApi/userClient.api';

@WebSocketGateway({ path: '/ws', cors: true })
export class SocketProvider implements OnGatewayConnection, OnGatewayDisconnect, OnGatewayInit {
  private services: { [key: string]: string };

  constructor(
    private readonly jwtService: JwtService,
    private configService: ConfigService,
    private readonly als: AsyncLocalStorage<AuthContext>,
    private readonly userClientApi: UserClientApi,
  ) {
    this.services = this.configService.get(EJsonConfig.LIST_SERVICE);
  }

  @WebSocketServer() server: Server;

  private clientConnections: Map<string, ClientSocket> = new Map();

  afterInit(server: Server) {
    server.use(async (socket: Socket, next) => {
      const { token } = socket.handshake.auth;
      if (!token) {
        next(new Error('Authorization token is missing'));
        return;
      }

      try {
        const { userId, authorities, provider, clientType, deviceId } = await this.jwtService.verifyToken(token);
        const session = await this.userClientApi.verifySessionByDeviceId(
          deviceId,
          userId,
          socket.handshake.headers['user-agent'],
        );
        const authContext = new AuthContext(userId, provider, authorities, clientType, deviceId, session.id);
        this.als.run(authContext, () => next());
      } catch (error) {
        Logger.log(error);
        next(error);
      }
    });
  }

  async handleConnection(client: Socket): Promise<void> {
    const match = (client.handshake.url || '').split('?')[0].match(/^\/ws\/([^/]+)\/(.+)$/);
    if (!match) {
      client.emit('error', { message: `Invalid URL format. Expected: /ws/{service}/{namespace}` });
      client.disconnect();
      return;
    }

    const targetService = match[1];
    const namespace = match[2].replace(/\/$/, '');

    Logger.log(`Client ${client.id} connect to service: ${targetService}, namespace: ${namespace}`);
    const backendSocket = await this.getOrCreateBackendConnection(client, targetService, namespace);

    if (!backendSocket) {
      client.emit('error', { message: `Failed to connect to service: ${targetService}` });
      client.disconnect();
      return;
    }

    // Lắng nghe mọi sự kiện từ client và chuyển tiếp tới backend
    client.onAny((event, ...args) => {
      Logger.log(`Forwarding event "${event}" from client ${client.id} to ${targetService}/${namespace}`);
      backendSocket.emit(event, ...args);
    });

    // Lắng nghe phản hồi từ backend và chuyển tiếp về client
    backendSocket.onAny((event, ...args) => {
      Logger.log(`Forwarding event "${event}" from server ${targetService}/${namespace} to client ${client.id}`);
      client.emit(event, ...args);
    });

    client.on('disconnect', () =>
      Logger.log(`Client ${client.id} disconnected from service: ${targetService}/${namespace}`),
    );
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const backendSocket = this.clientConnections.get(client.id);
    if (backendSocket) {
      backendSocket.disconnect();
      this.clientConnections.delete(client.id);
    }
  }

  private async getOrCreateBackendConnection(
    client: Socket,
    service: string,
    namespace: string,
  ): Promise<ClientSocket | null> {
    const authContext = this.als.getStore();
    const serviceKey = `${service}/${namespace}`;
    if (this.clientConnections.has(client.id)) return this.clientConnections.get(serviceKey);

    const servicePath = this.services[service];
    if (!servicePath) return null;

    const { query, headers } = client.handshake;
    const backendSocket = io(`${servicePath}/${namespace}`, {
      transports: ['websocket'],
      query,
      extraHeaders: {
        origin: headers.origin || '',
        [CHeaderFields.USER_ID]: authContext.userId,
        [CHeaderFields.AUTHORITIES]: authContext.authorities.join(','),
      },
    });

    backendSocket.on('connect', () => Logger.log(`${client.id} connected to backend: ${service}/${namespace}`));

    backendSocket.on('connect_error', (error) => {
      Logger.error(`Error connecting to backend: ${service}/${namespace}`);
      Logger.error(error);
      client.emit('error', { message: error.message });
      client.disconnect();
      return null;
    });

    backendSocket.on('disconnect', (err) => {
      Logger.error(`${client.id} disconnected to backend: ${service}/${namespace}`, err);
      client.disconnect();
    });

    this.clientConnections.set(client.id, backendSocket);
    return backendSocket;
  }
}
