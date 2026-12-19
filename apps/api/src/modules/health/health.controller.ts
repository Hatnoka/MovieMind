import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService, HealthStatusPayload } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Liveness probe for MovieMind NestJS API (M0 Shell)' })
  @ApiOkResponse({ description: 'Service is running and responding.' })
  getHealth(): HealthStatusPayload {
    return this.healthService.getHealth();
  }
}
