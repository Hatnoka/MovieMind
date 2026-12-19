import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { validateEnv } from '../src/config/env.validation';
import { HealthController } from '../src/modules/health/health.controller';
import { HealthService } from '../src/modules/health/health.service';

describe('HealthModule & Environment Validation (M0)', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ NODE_ENV: 'test', API_PORT: 3000 })],
        }),
      ],
      controllers: [HealthController],
      providers: [HealthService],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('returns healthy status payload', () => {
    const result = controller.getHealth();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('moviemind-api');
    expect(result.environment).toBe('test');
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('validates default environment values cleanly', () => {
    const validated = validateEnv({ NODE_ENV: 'development', API_PORT: '3000' });
    expect(validated.API_PORT).toBe(3000);
    expect(validated.NODE_ENV).toBe('development');
  });

  it('rejects out-of-range API_PORT', () => {
    expect(() => validateEnv({ API_PORT: '99999' })).toThrow('Invalid environment configuration');
  });
});
