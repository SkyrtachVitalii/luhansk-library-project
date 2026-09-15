/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { App } from 'supertest/types';

describe('UsersController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;

  const mockPrismaService = {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
  };

  const sign = (role: 'user' | 'manager' | 'admin') =>
    jwtService.signAsync({ userId: 1, role });

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrismaService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
    jwtService = app.get(JwtService);
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  describe('GET /api/users', () => {
    it('rejects anonymous requests', () => {
      return request(app.getHttpServer()).get('/api/users').expect(401);
    });

    it('rejects a logged-in reader', async () => {
      const token = await sign('user');
      return request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });

    it('rejects a manager — user list is admin-only, same as the UI', async () => {
      const token = await sign('manager');
      return request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });

    it('returns users to admin without passwordHash', async () => {
      const token = await sign('admin');
      mockPrismaService.user.findMany.mockResolvedValue([
        { id: 1, email: 'admin@test.com', firstName: 'Ada' },
      ]);

      return request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect((res) => {
          expect(res.body).toEqual([
            { id: 1, email: 'admin@test.com', firstName: 'Ada' },
          ]);
          expect(res.body[0].passwordHash).toBeUndefined();
        });
    });

    it('accepts the JWT from the Cookie header that Next SSR sends', async () => {
      const token = await sign('admin');
      mockPrismaService.user.findMany.mockResolvedValue([
        { id: 1, email: 'admin@test.com' },
      ]);

      return request(app.getHttpServer())
        .get('/api/users')
        .set('Cookie', `token=${token}`)
        .expect(200);
    });
  });

  describe('POST /api/users', () => {
    it('rejects a manager who tries to create an admin', async () => {
      const token = await sign('manager');
      return request(app.getHttpServer())
        .post('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          firstName: 'Eve',
          lastName: 'User',
          email: 'eve@test.com',
          password: 'secret',
          role: 'admin',
        })
        .expect(403);
    });
  });

  describe('DELETE /api/users/:id', () => {
    it('rejects a logged-in reader', async () => {
      const token = await sign('user');
      return request(app.getHttpServer())
        .delete('/api/users/1')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });
  });
});
