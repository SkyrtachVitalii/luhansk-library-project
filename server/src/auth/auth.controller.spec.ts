/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { AuthGuard } from './guards/auth.guard';
import { JwtService } from '@nestjs/jwt';
import { Response, Request } from 'express';

describe('AuthController', () => {
  let authController: AuthController;
  let authService: jest.Mocked<AuthService>;
  let usersService: jest.Mocked<UsersService>;

  beforeEach(async () => {
    const mockAuthService = {
      register: jest.fn(),
      login: jest.fn(),
    };
    const mockUsersService = {
      findOneById: jest.fn(),
    };
    const mockJwtService = {
      verifyAsync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    authController = module.get<AuthController>(AuthController);
    authService = module.get(AuthService);
    usersService = module.get(UsersService);
  });

  describe('register', () => {
    it('should register user and return message', async () => {
      const dto: any = { email: 'test@test.com' };
      authService.register.mockResolvedValue({
        id: 1,
        email: 'test@test.com',
      } as any);
      const result = await authController.register(dto);
      expect(result).toEqual({
        message: 'User registered successfully',
        user: { id: 1, email: 'test@test.com' },
      });
    });
  });

  describe('login', () => {
    it('should login user and set cookie', async () => {
      const dto: any = { email: 'test@test.com', password: 'pass' };
      authService.login.mockResolvedValue({
        user: { id: 1 } as any,
        token: 'token',
      });

      const mockRes: Partial<Response> = { cookie: jest.fn() };

      const result = await authController.login(dto, mockRes as Response);

      expect(mockRes.cookie).toHaveBeenCalledWith(
        'token',
        'token',
        expect.any(Object),
      );
      expect(result).toEqual({
        message: 'Logged in successfully',
        user: { id: 1 },
        token: 'token',
      });
    });
  });

  describe('logout', () => {
    it('should clear cookie', () => {
      const mockRes: Partial<Response> = { clearCookie: jest.fn() };
      const result = authController.logout(mockRes as Response);
      expect(mockRes.clearCookie).toHaveBeenCalledWith(
        'token',
        expect.any(Object),
      );
      expect(result).toEqual({ message: 'Logged out successfully' });
    });
  });

  describe('getMe', () => {
    it('should return isAuthenticated false if no user in request', async () => {
      const mockReq: Partial<Request> = {};
      const result = await authController.getMe(mockReq as Request);
      expect(result).toEqual({ user: null, isAuthenticated: false });
    });

    it('should return isAuthenticated true if user found', async () => {
      const mockReq: any = { user: { userId: 1 } };
      // findOneById більше не віддає passwordHash — його прибирає сам Prisma
      usersService.findOneById.mockResolvedValue({
        id: 1,
        email: 'test@test.com',
      } as any);

      const result = await authController.getMe(mockReq as Request);

      expect(result).toEqual({
        user: { id: 1, email: 'test@test.com' },
        isAuthenticated: true,
      });
    });
  });
});
