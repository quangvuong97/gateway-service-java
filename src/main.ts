import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import * as cookieParser from 'cookie-parser';
import { WinstonModule } from 'nest-winston';

import { AppModule } from './app.module';
import { EEnvConfig, EJsonConfig } from './common/constants';
import { RequestExceptionsFilter } from './common/exceptions/requestExceptions.filter';
import { createLoggerOption } from './common/utils/utils';

export const NAME_JOB = 'Gateway Service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: WinstonModule.createLogger(createLoggerOption(NAME_JOB)) });

  const configService = app.get(ConfigService);
  Object.values(EEnvConfig).forEach((key) => Logger.log(`${key} = ${configService.get(key)}`));
  Object.values(EJsonConfig).forEach((key) =>
    Logger.log(`${key} = ${JSON.stringify(configService.get(key), null, 2)}`),
  );

  const port = configService.get(EEnvConfig.API_PORT) || 3000;

  app.useGlobalFilters(new RequestExceptionsFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Remove properties that don't have decorators
      forbidNonWhitelisted: false, // Throw error if non-whitelisted properties are present
      transform: true, // Automatically transform payloads to DTO instances
      transformOptions: {
        enableImplicitConversion: true, // Enable implicit type conversion
      },
    }),
  );
  app.use(cookieParser());
  app.enableCors({ origin: '*' });

  // Trigger 12312321123
  await app.listen(port);
  Logger.log(`🚀 Application is running on: http://localhost:${port}`);
}

bootstrap();
