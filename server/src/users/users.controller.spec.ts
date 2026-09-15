/* eslint-disable @typescript-eslint/unbound-method, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

describe('UsersController', () => {
  let controller: UsersController;
  let usersService: jest.Mocked<UsersService>;

  beforeEach(async () => {
    const mockUsersService = {
      create: jest.fn(),
      findAll: jest.fn(),
      remove: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: mockUsersService },
        { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(AdminGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<UsersController>(UsersController);
    usersService = module.get(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a user', async () => {
      const dto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: 'pass',
        gender: 'Male' as any,
        gdprConsent: true,
        phone: '123',
      };
      usersService.create.mockResolvedValue({ id: 1, ...dto } as any);

      const result = await controller.createUser(dto);
      expect(result).toEqual({
        message: 'Користувача успішно створено',
        user: { id: 1, ...dto },
      });
      expect(usersService.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('findAll', () => {
    it('should return all users', async () => {
      const users = [{ id: 1, email: 'test@test.com' }];
      usersService.findAll.mockResolvedValue(users as any);

      const result = await controller.getAllUsers();
      expect(result).toEqual(users);
      expect(usersService.findAll).toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('should remove a user by id', async () => {
      const user = { id: 1, email: 'test@test.com' };
      usersService.remove.mockResolvedValue(user as any);

      const result = await controller.deleteUser(1);
      expect(result).toEqual({ message: 'User deleted successfully' });
      expect(usersService.remove).toHaveBeenCalledWith(1);
    });
  });
});
