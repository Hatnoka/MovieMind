import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';

export interface HealthStatusPayload {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  database: 'up' | 'down';
  services: {
    postgres: 'up' | 'down';
    mlEngine: 'not_wired_in_m1';
  };
  activeModelTag: string | null;
}

@Injectable()
export class HealthService {
  private readonly startedAt = Date.now();

  constructor(
    private readonly configService: ConfigService,
    private readonly prismaService: PrismaService,
  ) {}

  async getHealth(): Promise<HealthStatusPayload> {
    const environment = this.configService.get<string>('NODE_ENV', 'development');
    const dbHealth = await this.prismaService.checkHealth();
    const isHealthy = dbHealth.status === 'up';

    return {
      status: isHealthy ? 'ok' : 'degraded',
      service: 'moviemind-api',
      version: '0.1.0',
      environment,
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      database: dbHealth.status,
      services: {
        postgres: dbHealth.status,
        mlEngine: 'not_wired_in_m1',
      },
      activeModelTag: null,
    };
  }
}
