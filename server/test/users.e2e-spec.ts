/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { Gender, Role, User } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../src/prisma/prisma.mock';
import { SafeUser } from '../src/users/users.service';
import { setupApp } from '../src/setup-app';

const makeSafeUser = (overrides: Partial<SafeUser> = {}): SafeUser => ({
  id: 1,
  firstName: 'Ada',
  lastName: 'Lovelace',
  patronymic: null,
  email: 'admin@test.com',
  phone: '',
  dateOfBirth: new Date('2000-01-01T00:00:00.000Z'),
  gender: Gender.Female,
  address: '',
  education: null,
  activitiField: null,
  workplace: null,
  addictionalInfo: null,
  gdprConsent: true,
  role: Role.admin,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  updatedAt: new Date('2025-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('UsersController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let mockPrisma: MockPrismaService;

  const sign = (role: 'user' | 'manager' | 'admin', userId = 1) =>
    jwtService.signAsync({ userId, role });

  const mockActiveAdmin = (id = 1) => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id,
      role: Role.admin,
    } as unknown as User);
  };

  beforeEach(async () => {
    mockPrisma = createMockPrismaService();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    jwtService = app.get(JwtService);
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  describe('GET /api/users', () => {
    it('rejects anonymous requests without hitting DB', async () => {
      await request(app.getHttpServer()).get('/api/users').expect(401);
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects a logged-in reader without hitting DB', async () => {
      const token = await sign('user');
      await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects a manager without hitting DB — user list is admin-only', async () => {
      const token = await sign('manager');
      await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
      expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('rejects a revoked/demoted admin even with a valid JWT', async () => {
      const token = await sign('admin', 1);
      mockPrisma.user.findUnique.mockResolvedValueOnce({
        id: 1,
        role: Role.manager,
      } as unknown as User);

      await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });

    it('returns users to active admin without passwordHash', async () => {
      const token = await sign('admin');
      mockActiveAdmin();
      mockPrisma.user.findMany.mockResolvedValue([
        makeSafeUser(),
      ] as unknown as User[]);

      const res = await request(app.getHttpServer())
        .get('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const body = res.body as Array<SafeUser & { passwordHash?: string }>;
      expect(body).toHaveLength(1);
      expect(body[0].email).toBe('admin@test.com');
      expect(body[0].firstName).toBe('Ada');
      expect(body[0].passwordHash).toBeUndefined();
    });

    it('accepts the JWT from the Cookie header that Next SSR sends', async () => {
      const token = await sign('admin');
      mockActiveAdmin();
      mockPrisma.user.findMany.mockResolvedValue([
        makeSafeUser(),
      ] as unknown as User[]);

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

    it('allows active admin to create a user with explicit role and normalized email', async () => {
      const token = await sign('admin');
      const created = makeSafeUser({
        id: 2,
        email: 'manager@test.com',
        role: Role.manager,
      });
      mockActiveAdmin();
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValue(created as unknown as User);

      const res = await request(app.getHttpServer())
        .post('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'Manager@Test.com',
          password: 'secret',
          role: 'manager',
        })
        .expect(201);

      const body = res.body as {
        message: string;
        user: SafeUser & { passwordHash?: string };
      };
      expect(body.message).toBe('Користувача успішно створено');
      expect(body.user.role).toBe('manager');
      expect(body.user.passwordHash).toBeUndefined();
      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'manager@test.com',
          }) as Record<string, unknown>,
        }),
      );
    });

    it('rejects invalid DTO payload or missing password with 400', async () => {
      const token = await sign('admin');
      mockActiveAdmin();
      return request(app.getHttpServer())
        .post('/api/users')
        .set('Authorization', `Bearer ${token}`)
        .send({
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'not-an-email',
          password: '123',
        })
        .expect(400);
    });
  });

  describe('GET /api/users/:id', () => {
    it('returns 404 when user is not found', async () => {
      const token = await sign('admin');
      mockActiveAdmin();
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);

      return request(app.getHttpServer())
        .get('/api/users/999')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('returns safe user by id for active admin', async () => {
      const token = await sign('admin');
      mockActiveAdmin();
      mockPrisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 5 }) as unknown as User,
      );

      const res = await request(app.getHttpServer())
        .get('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const body = res.body as SafeUser & { passwordHash?: string };
      expect(body.id).toBe(5);
      expect(body.passwordHash).toBeUndefined();
    });
  });

  describe('PATCH /api/users/:id', () => {
    it('rejects non-admin roles with 403', async () => {
      const token = await sign('manager');
      return request(app.getHttpServer())
        .patch('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .send({ firstName: 'Updated' })
        .expect(403);
    });

    it('prevents admin from demoting their own role', async () => {
      const token = await sign('admin', 1);
      mockActiveAdmin(1);

      return request(app.getHttpServer())
        .patch('/api/users/1')
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'manager' })
        .expect(400);
    });

    it('prevents demoting the last remaining admin', async () => {
      const token = await sign('admin', 1);
      mockActiveAdmin(1);
      mockPrisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 5, role: Role.admin }) as unknown as User,
      );
      mockPrisma.user.count.mockResolvedValueOnce(1);

      return request(app.getHttpServer())
        .patch('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .send({ role: 'user' })
        .expect(400);
    });

    it('rejects whitespace-only password with 400', async () => {
      const token = await sign('admin');
      mockActiveAdmin();

      return request(app.getHttpServer())
        .patch('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .send({ password: '      ' })
        .expect(400);
    });

    it('returns 400 when changing email to an existing email', async () => {
      const token = await sign('admin');
      mockActiveAdmin();
      mockPrisma.user.findUnique
        .mockResolvedValueOnce(
          makeSafeUser({ id: 5, email: 'old@test.com' }) as unknown as User,
        )
        .mockResolvedValueOnce({
          ...makeSafeUser({ id: 9, email: 'taken@test.com' }),
          passwordHash: 'hash',
        });

      return request(app.getHttpServer())
        .patch('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .send({ email: 'taken@test.com' })
        .expect(400);
    });

    it('updates user and omits passwordHash', async () => {
      const token = await sign('admin');
      const updated = makeSafeUser({
        id: 5,
        firstName: 'Updated',
        role: Role.manager,
      });
      mockActiveAdmin();
      mockPrisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 5, role: Role.user }) as unknown as User,
      );
      mockPrisma.user.update.mockResolvedValue(updated as unknown as User);

      const res = await request(app.getHttpServer())
        .patch('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .send({ firstName: 'Updated', role: 'manager' })
        .expect(200);

      const body = res.body as {
        message: string;
        user: SafeUser & { passwordHash?: string };
      };
      expect(body.message).toBe('Дані користувача оновлено');
      expect(body.user.firstName).toBe('Updated');
      expect(body.user.role).toBe('manager');
      expect(body.user.passwordHash).toBeUndefined();
    });
  });

  describe('DELETE /api/users/:id', () => {
    it('rejects a logged-in reader', async () => {
      const token = await sign('user');
      return request(app.getHttpServer())
        .delete('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    });

    it('prevents admin from deleting their own account', async () => {
      const token = await sign('admin', 1);
      mockActiveAdmin(1);
      return request(app.getHttpServer())
        .delete('/api/users/1')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);
    });

    it('returns 404 when admin deletes a non-existent user', async () => {
      const token = await sign('admin');
      mockActiveAdmin();
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);

      return request(app.getHttpServer())
        .delete('/api/users/999')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);
    });

    it('allows active admin to delete an existing non-admin user', async () => {
      const token = await sign('admin');
      const user = makeSafeUser({ id: 5, role: Role.user });
      mockActiveAdmin();
      mockPrisma.user.findUnique.mockResolvedValueOnce(user as unknown as User);
      mockPrisma.user.delete.mockResolvedValue(user as unknown as User);

      return request(app.getHttpServer())
        .delete('/api/users/5')
        .set('Authorization', `Bearer ${token}`)
        .expect(200)
        .expect({ message: 'User deleted successfully' });
    });
  });
});
