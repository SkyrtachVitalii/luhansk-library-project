/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { Gender, Role, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../src/prisma/prisma.mock';
import { SafeUser } from '../src/users/users.service';
import { setupApp } from '../src/setup-app';

interface RegisterResponseBody {
  message: string;
  user: SafeUser & { passwordHash?: string };
}

interface LoginResponseBody {
  message: string;
  token: string;
  user: SafeUser & { passwordHash?: string };
}

interface MeResponseBody {
  isAuthenticated: boolean;
  user: (SafeUser & { passwordHash?: string }) | null;
}

const extractSetCookies = (header: string | string[] | undefined): string[] => {
  if (Array.isArray(header)) {
    return header;
  }
  return header ? [header] : [];
};

const makeSafeUser = (overrides: Partial<SafeUser> = {}): SafeUser => ({
  id: 1,
  firstName: 'Test',
  lastName: 'User',
  patronymic: null,
  email: 'test@test.com',
  phone: '',
  dateOfBirth: new Date('2000-01-01T00:00:00.000Z'),
  gender: Gender.Male,
  address: '',
  education: null,
  activitiField: null,
  workplace: null,
  addictionalInfo: null,
  gdprConsent: true,
  role: Role.user,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  updatedAt: new Date('2025-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let mockPrisma: MockPrismaService;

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

  describe('POST /api/auth/register', () => {
    it('registers a new user, strips role from body, and omits passwordHash', async () => {
      const createdUser = makeSafeUser({ email: 'new@test.com' });
      mockPrisma.user.findUnique.mockResolvedValue(null);
      mockPrisma.user.create.mockResolvedValue(createdUser as unknown as User);

      const res = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          firstName: 'Test',
          lastName: 'User',
          email: 'new@test.com',
          password: 'password123',
          role: 'admin',
        })
        .expect(201);

      const body = res.body as RegisterResponseBody;
      expect(body.message).toBe('User registered successfully');
      expect(body.user.email).toBe('new@test.com');
      expect(body.user.role).toBe('user');
      expect(body.user.passwordHash).toBeUndefined();
      expect(mockPrisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          omit: { passwordHash: true },
          data: expect.objectContaining({
            email: 'new@test.com',
            role: 'user',
          }) as Record<string, unknown>,
        }),
      );
    });

    it('returns 400 if required fields are missing', () => {
      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({ email: 'incomplete@test.com' })
        .expect(400);
    });

    it('returns 400 when email is invalid, password is too short, or whitespace-only', async () => {
      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          firstName: 'Test',
          lastName: 'User',
          email: 'invalid-email',
          password: '123',
        })
        .expect(400);

      await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          firstName: 'Test',
          lastName: 'User',
          email: 'spaces@test.com',
          password: '      ',
        })
        .expect(400);
    });

    it('returns 400 if user with email already exists', () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...makeSafeUser(),
        passwordHash: 'hash',
      });

      return request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          firstName: 'Test',
          lastName: 'User',
          email: 'test@test.com',
          password: 'password123',
        })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('returns 400 when login email is malformed', () => {
      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'not-an-email', password: 'wrong' })
        .expect(400);
    });

    it('returns 401 when user is not found', () => {
      mockPrisma.user.findUnique.mockResolvedValue(null);

      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'wrong@test.com', password: 'wrong' })
        .expect(401);
    });

    it('returns 401 when password does not match', async () => {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash('correct-password', salt);

      mockPrisma.user.findUnique.mockResolvedValue({
        ...makeSafeUser(),
        passwordHash: hash,
      });

      return request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'test@test.com', password: 'wrong-password' })
        .expect(401);
    });

    it('returns token, safe user, and sets HttpOnly cookie on success', async () => {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash('password', salt);

      mockPrisma.user.findUnique.mockResolvedValue({
        ...makeSafeUser(),
        passwordHash: hash,
      });

      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'test@test.com', password: 'password' })
        .expect(201);

      const body = res.body as LoginResponseBody;
      expect(body.message).toBe('Logged in successfully');
      expect(body.token).toBeDefined();
      expect(body.user.email).toBe('test@test.com');
      expect(body.user.passwordHash).toBeUndefined();

      const cookies = extractSetCookies(res.headers['set-cookie']);
      expect(cookies.some((c) => c.startsWith(`token=${body.token}`))).toBe(
        true,
      );
      expect(cookies.some((c) => c.includes('HttpOnly'))).toBe(true);
      expect(cookies.some((c) => c.includes('Max-Age=172800'))).toBe(true);
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 401 when unauthenticated', () => {
      return request(app.getHttpServer()).get('/api/auth/me').expect(401);
    });

    it('returns 401 when token is invalid', () => {
      return request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', 'Bearer invalid.jwt.token')
        .expect(401);
    });

    it('returns authenticated user with valid Bearer token', async () => {
      const user = makeSafeUser({ id: 7, email: 'reader@test.com' });
      const token = await jwtService.signAsync({ userId: 7, role: 'user' });
      mockPrisma.user.findUnique.mockResolvedValue(user as unknown as User);

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const body = res.body as MeResponseBody;
      expect(body.isAuthenticated).toBe(true);
      expect(body.user?.id).toBe(7);
      expect(body.user?.email).toBe('reader@test.com');
      expect(body.user?.passwordHash).toBeUndefined();
    });

    it('returns authenticated user when JWT is passed via Cookie header', async () => {
      const user = makeSafeUser({ id: 3, email: 'cookie@test.com' });
      const token = await jwtService.signAsync({ userId: 3, role: 'user' });
      mockPrisma.user.findUnique.mockResolvedValue(user as unknown as User);

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Cookie', `token=${token}`)
        .expect(200);

      const body = res.body as MeResponseBody;
      expect(body.isAuthenticated).toBe(true);
      expect(body.user?.email).toBe('cookie@test.com');
    });

    it('returns isAuthenticated false when user no longer exists in DB', async () => {
      const token = await jwtService.signAsync({ userId: 404, role: 'user' });
      mockPrisma.user.findUnique.mockResolvedValue(null);

      const res = await request(app.getHttpServer())
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      const body = res.body as MeResponseBody;
      expect(body).toEqual({ user: null, isAuthenticated: false });
    });
  });

  describe('POST /api/auth/logout', () => {
    it('clears token cookie and returns success message', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/logout')
        .expect(201);

      expect(res.body).toEqual({ message: 'Logged out successfully' });
      const cookies = extractSetCookies(res.headers['set-cookie']);
      expect(cookies.some((c) => c.startsWith('token=;'))).toBe(true);
    });
  });
});
