import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { validateEnv } from '../src/config/env.validation';
import { HealthController } from '../src/modules/health/health.controller';
import { HealthService } from '../src/modules/health/health.service';

describe('HealthModule & Environment Validation (M1)', () => {
  const mockCheckHealth = jest.fn();
  let controller: HealthController;

  beforeEach(async () => {
    mockCheckHealth.mockReset();
    mockCheckHealth.mockResolvedValue({ status: 'up', latencyMs: 2 });

    const module: TestingModule = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              NODE_ENV: 'test',
              API_PORT: 3000,
              DATABASE_URL: 'postgresql://moviemind:dev@localhost:5433/moviemind?schema=public',
            }),
          ],
        }),
      ],
      controllers: [HealthController],
      providers: [
        HealthService,
        {
          provide: PrismaService,
          useValue: { checkHealth: mockCheckHealth },
        },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('returns healthy status payload with postgres up and backward-compatible database field', async () => {
    const result = await controller.getHealth();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('moviemind-api');
    expect(result.environment).toBe('test');
    expect(result.database).toBe('up');
    expect(result.services.postgres).toBe('up');
    expect(result.services.mlEngine).toBe('not_wired_in_m1');
    expect(result.activeModelTag).toBeNull();
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });

  it('returns degraded status when PostgreSQL health probe fails', async () => {
    mockCheckHealth.mockResolvedValueOnce({ status: 'down', latencyMs: 5 });
    const result = await controller.getHealth();
    expect(result.status).toBe('degraded');
    expect(result.database).toBe('down');
    expect(result.services.postgres).toBe('down');
  });

  it('validates complete environment configuration cleanly', () => {
    const validated = validateEnv({
      NODE_ENV: 'development',
      API_PORT: '3000',
      DATABASE_URL: 'postgresql://moviemind:dev@localhost:5433/moviemind?schema=public',
    });
    expect(validated.API_PORT).toBe(3000);
    expect(validated.NODE_ENV).toBe('development');
    expect(validated.DATABASE_URL).toContain('postgresql://');
  });

  it('fails fast when DATABASE_URL is missing or invalid', () => {
    expect(() => validateEnv({ NODE_ENV: 'development', API_PORT: '3000' })).toThrow(
      'Invalid environment configuration',
    );
    expect(() =>
      validateEnv({
        NODE_ENV: 'development',
        API_PORT: '3000',
        DATABASE_URL: 'mysql://user:pass@localhost:3306/db',
      }),
    ).toThrow('Invalid environment configuration');
  });

  it('rejects out-of-range API_PORT', () => {
    expect(() =>
      validateEnv({
        API_PORT: '99999',
        DATABASE_URL: 'postgresql://moviemind:dev@localhost:5433/moviemind',
      }),
    ).toThrow('Invalid environment configuration');
  });
});
