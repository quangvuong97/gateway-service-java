export class CHeaderFields {
  static AUTHORIZATION = 'Authorization';

  static USER_ID = 'user-id';

  static AUTHORITIES = 'authorities';

  static PROVIDER = 'provider';

  static ORIGIN = 'origin';

  static X_FORWARD_ORIGIN = 'x-forward-origin';

  static X_ACTION_LOG = 'x-action-log';

  static X_CLIENT_TYPE = 'x-client-type';

  static DEVICE_ID = 'device-id';
}

export enum EEnvConfig {
  PROJECT_ENV = 'PROJECT_ENV',
  API_PORT = 'API_PORT',

  INTERNAL_USERNAME = 'INTERNAL_USERNAME',
  INTERNAL_PASSWORD = 'INTERNAL_PASSWORD',

  CLIENT_USERNAME = 'CLIENT_USERNAME',
  CLIENT_PASSWORD = 'CLIENT_PASSWORD',

  KAFKA_BROKER_URL = 'KAFKA_BROKER_URL',

  DNS_AUTH_SERVICE = 'DNS_AUTH_SERVICE',
  DNS_USER_SERVICE = 'DNS_USER_SERVICE',
}

export enum EJsonConfig {
  LIST_SERVICE = 'LIST_SERVICE',
  DEEPLINK_CONFIG = 'DEEPLINK_CONFIG',
}
