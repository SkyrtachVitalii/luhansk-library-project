/* eslint-disable @typescript-eslint/unbound-method, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs');

describe('AuthService', () => {
  let authService: AuthService;
  let usersService: jest.Mocked<UsersService>;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    const mockUsersService = {
      create: jest.fn(),
      findOneByEmail: jest.fn(),
    };
    const mockJwtService = {
      signAsync: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
    usersService = module.get(UsersService);
    jwtService = module.get(JwtService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should successfully register a user', async () => {
      const createUserDto: any = {
        email: 'test@test.com',
        password: 'password',
      };
      const expectedUser: any = { id: 1, ...createUserDto };

      usersService.create.mockResolvedValue(expectedUser);

      const result = await authService.register(createUserDto);
      expect(result).toEqual(expectedUser);
      expect(usersService.create).toHaveBeenCalledWith(createUserDto);
    });

    it('should ignore a role passed in the request body', async () => {
      const createUserDto: any = {
        email: 'test@test.com',
        password: 'password',
        role: 'admin',
      };
      usersService.create.mockResolvedValue({ id: 1 } as any);

      await authService.register(createUserDto);

      expect(usersService.create).toHaveBeenCalledWith({
        email: 'test@test.com',
        password: 'password',
      });
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException if user not found', async () => {
      usersService.findOneByEmail.mockResolvedValue(null);
      await expect(
        authService.login({ email: 'test@test.com', password: 'password' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if password does not match', async () => {
      usersService.findOneByEmail.mockResolvedValue({
        id: 1,
        passwordHash: 'hash',
        role: 'user',
      } as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        authService.login({ email: 'test@test.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should return user without password and token if login successful', async () => {
      const mockUser = {
        id: 1,
        passwordHash: 'hash',
        role: 'user',
        email: 'test@test.com',
      };
      usersService.findOneByEmail.mockResolvedValue(mockUser as any);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      jwtService.signAsync.mockResolvedValue('token');

      const result = await authService.login({
        email: 'test@test.com',
        password: 'password',
      });

      expect(result).toEqual({
        user: { id: 1, role: 'user', email: 'test@test.com' },
        token: 'token',
      });
      expect(jwtService.signAsync).toHaveBeenCalledWith({
        userId: 1,
        role: 'user',
      });
    });
  });
});
