import { join } from 'path';

import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService, HealthIndicatorFunction, HttpHealthIndicator } from '@nestjs/terminus';
import { EEnvConfig, EJsonConfig } from 'src/common/constants';

@ApiTags('healthz')
@Controller('healthz')
export class HealthController {
  constructor(
    private health: HealthCheckService,
    private http: HttpHealthIndicator,
    private configService: ConfigService,
  ) {}

  @Get()
  @HealthCheck()
  async getHealth() {
    const services = JSON.parse(this.configService.get(EJsonConfig.LIST_SERVICE));

    const healthChecks: HealthIndicatorFunction[] = Object.entries(services).map(
      ([serviceName, serviceUrl]: [string, string]) => {
        const internalUsername = this.configService.get(EEnvConfig.INTERNAL_USERNAME);
        const internalPassword = this.configService.get(EEnvConfig.INTERNAL_PASSWORD);
        return () =>
          this.http.pingCheck(serviceName, join(serviceUrl, 'healthz'), {
            headers: {
              authorization: `Basic ${Buffer.from(`${internalUsername}:${internalPassword}`).toString('base64')}`,
            },
          });
      },
    );

    return this.health.check(healthChecks);
  }
}
