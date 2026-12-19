import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService, HealthStatusPayload } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Health & database connectivity probe for MovieMind NestJS API' })
  @ApiOkResponse({ description: 'Service status and PostgreSQL connectivity state.' })
  async getHealth(): Promise<HealthStatusPayload> {
    return this.healthService.getHealth();
  }
}
