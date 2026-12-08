import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { OpenAPIObject } from '@nestjs/swagger';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createMockPrismaService } from '../src/prisma/prisma.mock';
import { setupApp } from '../src/setup-app';
import { setupSwagger } from '../src/swagger';

describe('Swagger OpenAPI (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const mockPrisma = createMockPrismaService();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    setupSwagger(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /api/docs serves Swagger UI HTML without strict CSP header', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs').expect(200);

    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['content-security-policy']).toBeUndefined();
    expect(res.text).toContain('Luhansk Library API — Swagger');
  });

  it('GET /api/docs-json exposes all current endpoints, RBAC schemes, and safe schemas', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    const doc = res.body as OpenAPIObject;
    expect(doc.info.title).toBe('Luhansk Library API');
    expect(doc.components?.securitySchemes).toHaveProperty('bearer');
    expect(doc.components?.securitySchemes).toHaveProperty('cookie');

    const paths = doc.paths;
    expect(paths['/api']?.get).toBeDefined();
    expect(paths['/api/health']?.get).toBeDefined();
    expect(paths['/api/auth/register']?.post).toBeDefined();
    expect(paths['/api/auth/login']?.post).toBeDefined();
    expect(paths['/api/auth/logout']?.post).toBeDefined();
    expect(paths['/api/auth/me']?.get).toBeDefined();
    expect(paths['/api/posts']?.get).toBeDefined();
    expect(paths['/api/posts']?.post).toBeDefined();
    expect(paths['/api/posts/old/{id}']?.get).toBeDefined();
    expect(paths['/api/upload']?.post).toBeDefined();
    expect(paths['/api/users']?.get).toBeDefined();
    expect(paths['/api/users']?.post).toBeDefined();
    expect(paths['/api/users/{id}']?.get).toBeDefined();
    expect(paths['/api/users/{id}']?.patch).toBeDefined();
    expect(paths['/api/users/{id}']?.delete).toBeDefined();

    const schemas = doc.components?.schemas as
      Record<string, { properties?: Record<string, unknown> }> | undefined;
    expect(schemas?.SafeUserDto?.properties).toBeDefined();
    expect(schemas?.SafeUserDto?.properties).not.toHaveProperty('passwordHash');
    expect(schemas?.RegisterDto?.properties).toBeDefined();
    expect(schemas?.RegisterDto?.properties).not.toHaveProperty('role');
  });
});
