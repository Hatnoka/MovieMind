import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface HealthStatusPayload {
  status: 'ok';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  database: 'not_configured_in_m0';
}

@Injectable()
export class HealthService {
  private readonly startedAt = Date.now();

  constructor(private readonly configService: ConfigService) {}

  getHealth(): HealthStatusPayload {
    const environment = this.configService.get<string>('NODE_ENV', 'development');
    return {
      status: 'ok',
      service: 'moviemind-api',
      version: '0.1.0',
      environment,
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      database: 'not_configured_in_m0',
    };
  }
}
