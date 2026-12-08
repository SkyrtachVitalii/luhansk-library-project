/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Gender, Prisma, Role, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { UsersService, SafeUser } from './users.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../prisma/prisma.mock';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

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

describe('UsersService', () => {
  let service: UsersService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return an array of users omitting passwordHash', async () => {
      const users = [makeSafeUser()];
      prisma.user.findMany.mockResolvedValue(users as unknown as User[]);

      const result = await service.findAll();

      expect(result).toEqual(users);
      expect(prisma.user.findMany).toHaveBeenCalledWith({
        omit: { passwordHash: true },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('findOneByEmail', () => {
    it('should normalize email to lowercase before querying', async () => {
      const user = makeUser();
      prisma.user.findUnique.mockResolvedValue(user);

      const result = await service.findOneByEmail('  TEST@Test.com  ');

      expect(result).toEqual(user);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@test.com' },
      });
    });
  });

  describe('findOneById', () => {
    it('should return a safe user by id', async () => {
      const user = makeSafeUser();
      prisma.user.findUnique.mockResolvedValue(user as unknown as User);

      const result = await service.findOneById(1);

      expect(result).toEqual(user);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 1 },
        omit: { passwordHash: true },
      });
    });

    it('should return null if user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const result = await service.findOneById(999);

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should throw BadRequestException if required fields are missing', async () => {
      const dto: CreateUserDto = {
        firstName: 'Test',
        lastName: '',
        email: 'test@test.com',
        password: 'password123',
      };

      await expect(service.create(dto)).rejects.toThrow(
        new BadRequestException(
          "Обов'язкові поля: email, password, firstName, lastName",
        ),
      );
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException if password is whitespace only', async () => {
      const dto: CreateUserDto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'test@test.com',
        password: '      ',
      };

      await expect(service.create(dto)).rejects.toThrow(
        new BadRequestException('Пароль не може складатися лише з пробілів'),
      );
    });

    it('should throw BadRequestException if email already exists', async () => {
      prisma.user.findUnique.mockResolvedValue(makeUser());

      const dto: CreateUserDto = {
        firstName: 'Test',
        lastName: 'User',
        email: 'Test@Test.com',
        password: 'password123',
        gender: Gender.Male,
        phone: '123',
      };

      await expect(service.create(dto)).rejects.toThrow(
        new BadRequestException('Користувач із таким email вже існує'),
      );
    });

    it('should map Prisma P2002 race-condition error to BadRequestException', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint', {
          code: 'P2002',
          clientVersion: '7.10.1',
        }),
      );

      await expect(
        service.create({
          firstName: 'Test',
          lastName: 'User',
          email: 'race@test.com',
          password: 'password123',
        }),
      ).rejects.toThrow(
        new BadRequestException('Користувач із таким email вже існує'),
      );
    });

    it('should normalize email, hash password, apply defaults, and omit passwordHash', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');

      const dto: CreateUserDto = {
        firstName: 'Test',
        lastName: 'User',
        email: '  TEST@Test.com ',
        password: 'password123',
      };
      const createdUser = makeSafeUser({ phone: '' });
      prisma.user.create.mockResolvedValue(createdUser as unknown as User);

      const result = await service.create(dto);

      expect(result).toEqual(createdUser);
      expect(bcrypt.genSalt).toHaveBeenCalledWith(10);
      expect(bcrypt.hash).toHaveBeenCalledWith('password123', 'salt');
      expect(prisma.user.create).toHaveBeenCalledWith({
        omit: { passwordHash: true },
        data: {
          firstName: 'Test',
          lastName: 'User',
          email: 'test@test.com',
          phone: '',
          passwordHash: 'hashedPassword',
          gender: Gender.Male,
          role: Role.user,
          dateOfBirth: expect.any(Date) as Date,
          address: '',
          gdprConsent: true,
        },
      });
    });

    it('should preserve explicit optional phone, gender, role, and profile fields', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');

      const dto: CreateUserDto = {
        firstName: 'Іван',
        lastName: 'Франко',
        patronymic: 'Якович',
        email: 'ivan@test.com',
        password: 'password123',
        phone: '+380991112233',
        gender: Gender.Male,
        role: Role.manager,
        dateOfBirth: '1995-05-20',
        address: 'м. Київ',
        gdprConsent: true,
      };
      const createdUser = makeSafeUser({
        firstName: 'Іван',
        lastName: 'Франко',
        patronymic: 'Якович',
        email: 'ivan@test.com',
        phone: '+380991112233',
        role: Role.manager,
        address: 'м. Київ',
      });
      prisma.user.create.mockResolvedValue(createdUser as unknown as User);

      const result = await service.create(dto);
      expect(result).toEqual(createdUser);
      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          omit: { passwordHash: true },
          data: expect.objectContaining({
            patronymic: 'Якович',
            address: 'м. Київ',
            role: Role.manager,
            dateOfBirth: new Date('1995-05-20'),
            gdprConsent: true,
          }) as Record<string, unknown>,
        }),
      );
    });
  });

  describe('update', () => {
    it('should throw NotFoundException if user does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.update(999, { firstName: 'Updated' }),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('should prevent admin from demoting their own role', async () => {
      await expect(
        service.update(1, { role: Role.manager }, 1),
      ).rejects.toThrow(
        new BadRequestException('Не можна змінити власну роль адміністратора'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('should prevent demoting the last remaining admin', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 2, role: Role.admin }) as unknown as User,
      );
      prisma.user.count.mockResolvedValueOnce(1);

      await expect(
        service.update(2, { role: Role.manager }, 1),
      ).rejects.toThrow(
        new BadRequestException(
          'У системі має залишитися щонайменше один адміністратор',
        ),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('should allow demoting an admin when another admin exists', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 2, role: Role.admin }) as unknown as User,
      );
      prisma.user.count.mockResolvedValueOnce(2);
      const updated = makeSafeUser({ id: 2, role: Role.manager });
      prisma.user.update.mockResolvedValue(updated as unknown as User);

      const result = await service.update(2, { role: Role.manager }, 1);
      expect(result.role).toBe(Role.manager);
    });

    it('should throw BadRequestException when changing email to an existing one', async () => {
      prisma.user.findUnique
        .mockResolvedValueOnce(
          makeSafeUser({ id: 1, email: 'a@test.com' }) as unknown as User,
        )
        .mockResolvedValueOnce(makeUser({ id: 2, email: 'taken@test.com' }));

      await expect(
        service.update(1, { email: 'TAKEN@test.com' }),
      ).rejects.toThrow(
        new BadRequestException('Користувач із таким email вже існує'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('should reject whitespace-only password in update', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 1 }) as unknown as User,
      );

      await expect(service.update(1, { password: '      ' })).rejects.toThrow(
        new BadRequestException('Пароль не може складатися лише з пробілів'),
      );
      expect(prisma.user.update).not.toHaveBeenCalled();
    });

    it('should update fields and hash new password when provided', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 2, email: 'test@test.com' }) as unknown as User,
      );
      (bcrypt.genSalt as jest.Mock).mockResolvedValue('salt');
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashedPassword');

      const updated = makeSafeUser({
        id: 2,
        firstName: 'NewName',
        role: Role.manager,
      });
      prisma.user.update.mockResolvedValue(updated as unknown as User);

      const dto: UpdateUserDto = {
        firstName: 'NewName',
        role: Role.manager,
        password: 'newSecret123',
      };

      const result = await service.update(2, dto, 1);

      expect(result).toEqual(updated);
      expect(bcrypt.hash).toHaveBeenCalledWith('newSecret123', 'salt');
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 2 },
        omit: { passwordHash: true },
        data: {
          firstName: 'NewName',
          role: Role.manager,
          passwordHash: 'newHashedPassword',
        },
      });
    });

    it('should update profile without touching passwordHash when password is omitted', async () => {
      prisma.user.findUnique.mockResolvedValueOnce(
        makeSafeUser({ id: 1, email: 'test@test.com' }) as unknown as User,
      );
      const updated = makeSafeUser({ phone: '+380501112233' });
      prisma.user.update.mockResolvedValue(updated as unknown as User);

      const result = await service.update(1, { phone: '+380501112233' }, 1);

      expect(result).toEqual(updated);
      expect(bcrypt.hash).not.toHaveBeenCalled();
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        omit: { passwordHash: true },
        data: { phone: '+380501112233' },
      });
    });
  });

  describe('remove', () => {
    it('should prevent deleting own account', async () => {
      await expect(service.remove(1, 1)).rejects.toThrow(
        new BadRequestException('Не можна видалити власний акаунт'),
      );
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(service.remove(5, 1)).rejects.toThrow(NotFoundException);
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('should prevent deleting the last remaining admin', async () => {
      prisma.user.findUnique.mockResolvedValue(
        makeSafeUser({ id: 5, role: Role.admin }) as unknown as User,
      );
      prisma.user.count.mockResolvedValue(1);

      await expect(service.remove(5, 1)).rejects.toThrow(
        new BadRequestException(
          'У системі має залишитися щонайменше один адміністратор',
        ),
      );
      expect(prisma.user.delete).not.toHaveBeenCalled();
    });

    it('should delete and return the safe user', async () => {
      const user = makeSafeUser({ id: 5, role: Role.user });
      prisma.user.findUnique.mockResolvedValue(user as unknown as User);
      prisma.user.delete.mockResolvedValue(user as unknown as User);

      const result = await service.remove(5, 1);

      expect(result).toEqual(user);
      expect(prisma.user.delete).toHaveBeenCalledWith({
        where: { id: 5 },
        omit: { passwordHash: true },
      });
    });
  });
});
