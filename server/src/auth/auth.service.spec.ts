import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Gender, Role, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { UsersService, SafeUser } from '../users/users.service';
import { CreateUserDto } from '../users/dto/create-user.dto';
import { RegisterDto } from './dto/register.dto';

jest.mock('bcryptjs');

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

const makeUser = (overrides: Partial<User> = {}): User => ({
  ...makeSafeUser(),
  passwordHash: 'hashed-password',
  ...overrides,
});

describe('AuthService', () => {
  let authService: AuthService;
  let createMock: jest.Mock<Promise<SafeUser>, [CreateUserDto]>;
  let findOneByEmailMock: jest.Mock<Promise<User | null>, [string]>;
  let signAsyncMock: jest.Mock<Promise<string>, [Record<string, unknown>]>;

  beforeEach(async () => {
    createMock = jest.fn<Promise<SafeUser>, [CreateUserDto]>();
    findOneByEmailMock = jest.fn<Promise<User | null>, [string]>();
    signAsyncMock = jest.fn<Promise<string>, [Record<string, unknown>]>();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: {
            create: createMock,
            findOneByEmail: findOneByEmailMock,
          },
        },
        {
          provide: JwtService,
          useValue: {
            signAsync: signAsyncMock,
          },
        },
      ],
    }).compile();

    authService = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should register a user and enforce Role.user', async () => {
      const registerDto: RegisterDto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: 'password',
      };
      const expectedUser = makeSafeUser();

      createMock.mockResolvedValue(expectedUser);

      const result = await authService.register(registerDto);
      expect(result).toEqual(expectedUser);
      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: 'Test',
          lastName: 'User',
          email: 'test@test.com',
          password: 'password',
          role: Role.user,
        }),
      );
    });

    it('should ignore any unexpected role property on runtime payload', async () => {
      const maliciousPayload = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: 'password',
        role: Role.admin,
      } as unknown as RegisterDto;
      createMock.mockResolvedValue(makeSafeUser());

      await authService.register(maliciousPayload);

      expect(createMock).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'test@test.com',
          role: Role.user,
        }),
      );
    });
  });

  describe('login', () => {
    it('should throw UnauthorizedException if user not found', async () => {
      findOneByEmailMock.mockResolvedValue(null);

      await expect(
        authService.login({ email: 'test@test.com', password: 'password' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if password does not match', async () => {
      findOneByEmailMock.mockResolvedValue(makeUser());
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        authService.login({ email: 'test@test.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should return user without passwordHash and token if login successful', async () => {
      const mockUser = makeUser({ id: 5, role: Role.manager });
      const expectedSafeUser = makeSafeUser({ id: 5, role: Role.manager });

      findOneByEmailMock.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      signAsyncMock.mockResolvedValue('jwt-token');

      const result = await authService.login({
        email: 'test@test.com',
        password: 'password',
      });

      expect(result).toEqual({
        user: expectedSafeUser,
        token: 'jwt-token',
      });
      expect(signAsyncMock).toHaveBeenCalledWith({
        userId: 5,
        role: Role.manager,
      });
    });
  });
});
