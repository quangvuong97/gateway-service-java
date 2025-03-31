import { ConfigService } from '@nestjs/config';
import { ClientsProviderAsyncOptions, MicroserviceOptions, Transport } from '@nestjs/microservices';
import { v4 as uuidV4 } from 'uuid';

import { EEnvConfig } from '../constants';

import { getNameService } from './utils';

export const KAFKA_CLIENT_SERVICE_PROVIDER = 'KAFKA_CLIENT_SERVICE_PROVIDER';

function getKafkaClientId(configService: ConfigService) {
  return `${getNameService()}-${configService.get(EEnvConfig.PROJECT_ENV)}`;
}

export function microserviceKafkaOptions(configService: ConfigService): MicroserviceOptions {
  const clientId = getKafkaClientId(configService);
  return {
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId,
        brokers: [configService.get(EEnvConfig.KAFKA_BROKER_URL)],
      },
      consumer: {
        groupId: clientId,
        heartbeatInterval: 3000,
        sessionTimeout: 45000,
      },
      run: {
        autoCommit: true,
      },
      subscribe: {
        fromBeginning: false,
      },
    },
  };
}

export function createKafkaClientModule(): ClientsProviderAsyncOptions {
  return {
    name: KAFKA_CLIENT_SERVICE_PROVIDER,
    inject: [ConfigService],
    useFactory: async (configService: ConfigService) => {
      const clientId = getKafkaClientId(configService);
      return {
        transport: Transport.KAFKA,
        options: {
          client: {
            clientId,
            brokers: [configService.get(EEnvConfig.KAFKA_BROKER_URL)],
          },
          consumer: {
            groupId: clientId,
            heartbeatInterval: 3000,
            sessionTimeout: 45000,
          },
        },
      };
    },
  };
}

export interface KafkaPayload<T> {
  messageId: string;
  source: string;
  eventType: string;
  data: T;
  metadata?: {
    retryCount?: number;
    priority?: string;
    traceID?: string;
  };
}

export function requestKafkaPayload<T>(
  data: T,
  eventType: string,
  metadata?: { retryCount?: number; priority?: string; traceID?: string },
): KafkaPayload<T> {
  return {
    messageId: uuidV4(),
    source: getNameService(),
    eventType,
    data,
    metadata: {
      retryCount: metadata?.retryCount || 0,
      priority: metadata?.priority,
      traceID: metadata?.traceID,
    },
  };
}

export enum EKafkaOutputTopic {
  REQUEST_LOG_ACTION = 'nexta.log.request_log_action',
}
