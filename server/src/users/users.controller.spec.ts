import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Gender, Role } from '@prisma/client';
import { UsersController } from './users.controller';
import { UsersService, SafeUser } from './users.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ActiveAdminGuard } from '../auth/guards/active-admin.guard';
import { PrismaService } from '../prisma/prisma.service';
import { createMockPrismaService } from '../prisma/prisma.mock';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import type { JwtPayload } from '../auth/auth.types';

const makeSafeUser = (overrides: Partial<SafeUser> = {}): SafeUser => ({
  id: 1,
  firstName: 'Test',
  lastName: 'User',
  patronymic: null,
  email: 'test@test.com',
  phone: '123',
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

describe('UsersController', () => {
  let controller: UsersController;
  let createMock: jest.Mock<Promise<SafeUser>, [CreateUserDto]>;
  let findAllMock: jest.Mock<Promise<SafeUser[]>, []>;
  let findOneByIdMock: jest.Mock<Promise<SafeUser | null>, [number]>;
  let updateMock: jest.Mock<
    Promise<SafeUser>,
    [number, UpdateUserDto, number | undefined]
  >;
  let removeMock: jest.Mock<Promise<SafeUser>, [number, number | undefined]>;

  beforeEach(async () => {
    createMock = jest.fn<Promise<SafeUser>, [CreateUserDto]>();
    findAllMock = jest.fn<Promise<SafeUser[]>, []>();
    findOneByIdMock = jest.fn<Promise<SafeUser | null>, [number]>();
    updateMock = jest.fn<
      Promise<SafeUser>,
      [number, UpdateUserDto, number | undefined]
    >();
    removeMock = jest.fn<Promise<SafeUser>, [number, number | undefined]>();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: {
            create: createMock,
            findAll: findAllMock,
            findOneById: findOneByIdMock,
            update: updateMock,
            remove: removeMock,
          },
        },
        { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
        { provide: PrismaService, useValue: createMockPrismaService() },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(ActiveAdminGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<UsersController>(UsersController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createUser', () => {
    it('should create a user and return message', async () => {
      const dto: CreateUserDto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: 'password123',
        gender: Gender.Male,
        phone: '123',
      };
      const createdUser = makeSafeUser();
      createMock.mockResolvedValue(createdUser);

      const result = await controller.createUser(dto);

      expect(result).toEqual({
        message: 'Користувача успішно створено',
        user: createdUser,
      });
      expect(createMock).toHaveBeenCalledWith(dto);
    });
  });

  describe('getAllUsers', () => {
    it('should return all users', async () => {
      const users = [makeSafeUser()];
      findAllMock.mockResolvedValue(users);

      const result = await controller.getAllUsers();

      expect(result).toEqual(users);
      expect(findAllMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('getUserById', () => {
    it('should return user by id', async () => {
      const user = makeSafeUser({ id: 5 });
      findOneByIdMock.mockResolvedValue(user);

      const result = await controller.getUserById(5);
      expect(result).toEqual(user);
      expect(findOneByIdMock).toHaveBeenCalledWith(5);
    });

    it('should throw NotFoundException when user does not exist', async () => {
      findOneByIdMock.mockResolvedValue(null);

      await expect(controller.getUserById(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('updateUser', () => {
    it('should pass actor userId to update service and return confirmation', async () => {
      const dto: UpdateUserDto = { firstName: 'Updated' };
      const updated = makeSafeUser({ id: 2, firstName: 'Updated' });
      const actor: JwtPayload = { userId: 1, role: Role.admin };
      updateMock.mockResolvedValue(updated);

      const result = await controller.updateUser(2, dto, actor);

      expect(result).toEqual({
        message: 'Дані користувача оновлено',
        user: updated,
      });
      expect(updateMock).toHaveBeenCalledWith(2, dto, 1);
    });
  });

  describe('deleteUser', () => {
    it('should remove a user by id passing actor userId and return confirmation', async () => {
      const actor: JwtPayload = { userId: 7, role: Role.admin };
      removeMock.mockResolvedValue(makeSafeUser());

      const result = await controller.deleteUser(1, actor);

      expect(result).toEqual({ message: 'User deleted successfully' });
      expect(removeMock).toHaveBeenCalledWith(1, 7);
    });

    it('should propagate BadRequestException from service when deleting self', async () => {
      const actor: JwtPayload = { userId: 7, role: Role.admin };
      removeMock.mockRejectedValue(
        new BadRequestException('Не можна видалити власний акаунт'),
      );

      await expect(controller.deleteUser(7, actor)).rejects.toThrow(
        new BadRequestException('Не можна видалити власний акаунт'),
      );
    });
  });
});
