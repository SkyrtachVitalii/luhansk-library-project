/* eslint-disable @typescript-eslint/unbound-method, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unused-vars */
import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs');

describe('UsersService', () => {
  let service: UsersService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const mockPrismaService = {
      user: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return an array of users', async () => {
      const users = [{ id: 1, email: 'test@test.com' }];
      (prisma.user.findMany as jest.Mock).mockResolvedValue(users as any);

      const result = await service.findAll();
      expect(result).toEqual(users);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        omit: { passwordHash: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findOneByEmail', () => {
    it('should return a user by email', async () => {
      const user = { id: 1, email: 'test@test.com' };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(user as any);

      const result = await service.findOneByEmail('test@test.com');
      expect(result).toEqual(user);
    });
  });

  describe('create', () => {
    it('should throw BadRequestException if email exists', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: 1,
        email: 'test@test.com',
      } as any);

      const dto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: 'pass',
        gender: 'Male' as any,
        gdprConsent: true,
        phone: '123',
      };
      await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    });

    it('should create a user and ask Prisma to omit passwordHash', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');

      const dto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: 'pass',
        gender: 'Male' as any,
        gdprConsent: true,
        phone: '123',
        role: 'user' as any,
      };
      const createdUser = { id: 1, email: dto.email };

      (prisma.user.create as jest.Mock).mockResolvedValue(createdUser as any);

      const result = await service.create(dto);

      expect(result).toEqual(createdUser);
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({ omit: { passwordHash: true } }),
      );
    });
  });

  describe('remove', () => {
    it('should throw NotFoundException if user not found', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(service.remove(1)).rejects.toThrow(NotFoundException);
    });

    it('should delete and return the user', async () => {
      const user = { id: 1, email: 'test@test.com' };
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(user as any);
      (prisma.user.delete as jest.Mock).mockResolvedValue(user as any);

      const result = await service.remove(1);
      expect(result).toEqual(user);
      expect(prisma.user.delete).toHaveBeenCalledWith({
        where: { id: 1 },
        omit: { passwordHash: true },
      });
    });
  });
});
