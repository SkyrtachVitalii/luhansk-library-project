import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Gender, Role } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersService, SafeUser } from '../users/users.service';
import { AuthGuard } from './guards/auth.guard';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import type { JwtPayload } from './auth.types';

const makeSafeUser = (overrides: Partial<SafeUser> = {}): SafeUser => ({
  id: 1,
  firstName: 'Test',
  lastName: 'User',
  patronymic: null,
  email: 'test@test.com',
  phone: '1234567890',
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

describe('AuthController', () => {
  let authController: AuthController;
  let registerMock: jest.Mock<Promise<SafeUser>, [RegisterDto]>;
  let loginMock: jest.Mock<
    Promise<{ user: SafeUser; token: string }>,
    [LoginDto]
  >;
  let findOneByIdMock: jest.Mock<Promise<SafeUser | null>, [number]>;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  const originalJwtExpiresIn = process.env.JWT_EXPIRES_IN;

  beforeEach(async () => {
    registerMock = jest.fn<Promise<SafeUser>, [RegisterDto]>();
    loginMock = jest.fn<
      Promise<{ user: SafeUser; token: string }>,
      [LoginDto]
    >();
    findOneByIdMock = jest.fn<Promise<SafeUser | null>, [number]>();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: { register: registerMock, login: loginMock },
        },
        {
          provide: UsersService,
          useValue: { findOneById: findOneByIdMock },
        },
        {
          provide: JwtService,
          useValue: { verifyAsync: jest.fn() },
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    authController = module.get<AuthController>(AuthController);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;

    if (originalJwtExpiresIn === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalJwtExpiresIn;

    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register user and return message', async () => {
      const dto: RegisterDto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: 'password',
      };
      const createdUser = makeSafeUser();
      registerMock.mockResolvedValue(createdUser);

      const result = await authController.register(dto);
      expect(result).toEqual({
        message: 'User registered successfully',
        user: createdUser,
      });
      expect(registerMock).toHaveBeenCalledWith(dto);
    });
  });

  describe('login', () => {
    it('should login user and set development 48h cookie options', async () => {
      process.env.NODE_ENV = 'test';
      delete process.env.VERCEL;
      delete process.env.JWT_EXPIRES_IN;

      const dto: LoginDto = { email: 'test@test.com', password: 'pass' };
      const user = makeSafeUser();
      loginMock.mockResolvedValue({ user, token: 'jwt-token' });

      const cookieMock = jest.fn();
      const mockRes = { cookie: cookieMock } as unknown as Response;

      const result = await authController.login(dto, mockRes);

      expect(cookieMock).toHaveBeenCalledWith('token', 'jwt-token', {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        maxAge: 48 * 60 * 60 * 1000,
      });
      expect(result).toEqual({
        message: 'Logged in successfully',
        user,
        token: 'jwt-token',
      });
    });

    it('should set secure sameSite=none 48h cookie in production', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.JWT_EXPIRES_IN;

      const dto: LoginDto = { email: 'test@test.com', password: 'pass' };
      const user = makeSafeUser();
      loginMock.mockResolvedValue({ user, token: 'prod-token' });

      const cookieMock = jest.fn();
      const mockRes = { cookie: cookieMock } as unknown as Response;

      await authController.login(dto, mockRes);

      expect(cookieMock).toHaveBeenCalledWith('token', 'prod-token', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        maxAge: 48 * 60 * 60 * 1000,
      });
    });
  });

  describe('logout', () => {
    it('should clear cookie with development options', () => {
      process.env.NODE_ENV = 'development';
      delete process.env.VERCEL;

      const clearCookieMock = jest.fn();
      const mockRes = { clearCookie: clearCookieMock } as unknown as Response;

      const result = authController.logout(mockRes);

      expect(clearCookieMock).toHaveBeenCalledWith('token', {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
      });
      expect(result).toEqual({ message: 'Logged out successfully' });
    });

    it('should clear cookie with production options on Vercel', () => {
      process.env.NODE_ENV = 'development';
      process.env.VERCEL = '1';

      const clearCookieMock = jest.fn();
      const mockRes = { clearCookie: clearCookieMock } as unknown as Response;

      authController.logout(mockRes);

      expect(clearCookieMock).toHaveBeenCalledWith('token', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
      });
    });
  });

  describe('getMe', () => {
    it('should return isAuthenticated false if no user in request', async () => {
      const result = await authController.getMe(undefined);
      expect(result).toEqual({ user: null, isAuthenticated: false });
      expect(findOneByIdMock).not.toHaveBeenCalled();
    });

    it('should return isAuthenticated false if user is not found in database', async () => {
      const currentUser: JwtPayload = { userId: 99, role: Role.user };
      findOneByIdMock.mockResolvedValue(null);

      const result = await authController.getMe(currentUser);

      expect(findOneByIdMock).toHaveBeenCalledWith(99);
      expect(result).toEqual({ user: null, isAuthenticated: false });
    });

    it('should return isAuthenticated true if user found', async () => {
      const user = makeSafeUser();
      const currentUser: JwtPayload = { userId: 1, role: Role.user };
      findOneByIdMock.mockResolvedValue(user);

      const result = await authController.getMe(currentUser);

      expect(findOneByIdMock).toHaveBeenCalledWith(1);
      expect(result).toEqual({
        user,
        isAuthenticated: true,
      });
    });
  });
});
