import {
  BadRequestException,
  INestApplication,
  ValidationError,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test, TestingModule } from '@nestjs/testing';
import helmet from 'helmet';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { ErrorDetail, HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { ResponseInterceptor } from '../src/common/interceptors/response.interceptor';

function flattenValidationErrors(errors: ValidationError[]): ErrorDetail[] {
  const details: ErrorDetail[] = [];
  for (const error of errors) {
    if (error.constraints) {
      for (const reason of Object.values(error.constraints)) {
        details.push({ field: error.property, reason });
      }
    }
  }
  return details;
}

describe('NestJS Foundation E2E — Health, Request-Id, Envelope & Swagger (M1)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.enableShutdownHooks();
    app.use(helmet());
    app.setGlobalPrefix('api');
    app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors: ValidationError[]) =>
          new BadRequestException({
            code: 'ERR_VALIDATION_FAILED',
            message: 'Input validation failed.',
            details: flattenValidationErrors(errors),
          }),
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());

    const swaggerConfig = new DocumentBuilder()
      .setTitle('MovieMind API')
      .setVersion('0.1.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns HTTP 200 with PostgreSQL UP and X-Request-Id header', async () => {
    const inboundId = 'm1-e2e-req-001';
    const response = await request(app.getHttpServer())
      .get('/api/v1/health')
      .set('X-Request-Id', inboundId)
      .expect(200);

    expect(response.headers['x-request-id']).toBe(inboundId);
    expect(response.body.success).toBe(true);
    expect(response.body.meta.requestId).toBe(inboundId);
    expect(response.body.data.status).toBe('ok');
    expect(response.body.data.database).toBe('up');
    expect(response.body.data.services.postgres).toBe('up');
    expect(response.body.data.services.mlEngine).toBe('not_wired_in_m1');
  });

  it('GET /api/docs-json serves OpenAPI JSON documenting /api/v1/health', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(response.body.info.title).toBe('MovieMind API');
    expect(response.body.paths['/api/v1/health']).toBeDefined();
  });

  it('returns standardized error envelope with X-Request-Id on 404 routes', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/does-not-exist-in-m1')
      .expect(404);

    expect(typeof response.headers['x-request-id']).toBe('string');
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('ERR_RESOURCE_NOT_FOUND');
    expect(response.body.meta.requestId).toBe(response.headers['x-request-id']);
  });
});
