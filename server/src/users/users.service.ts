import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';

/**
 * Користувач без хеша пароля. Все, що виходить за межі AuthService, має бути
 * саме такого типу — тоді забути `delete user.passwordHash` неможливо, бо
 * компілятор не дасть повернути повний `User` там, де очікується `SafeUser`.
 */
export type SafeUser = Omit<User, 'passwordHash'>;

export const normalizeEmail = (email: string): string =>
  email.trim().toLowerCase();

const isUniqueEmailError = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<SafeUser[]> {
    return this.prisma.user.findMany({
      omit: { passwordHash: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Єдиний метод, який повертає `passwordHash` — його потребує bcrypt.compare
   * у AuthService. Не використовувати ніде більше.
   */
  async findOneByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
    });
  }

  async findOneById(id: number): Promise<SafeUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      omit: { passwordHash: true },
    });
  }

  async create(data: CreateUserDto): Promise<SafeUser> {
    const {
      firstName,
      lastName,
      patronymic,
      email,
      password,
      role,
      phone,
      dateOfBirth,
      gender,
      address,
      education,
      activitiField,
      workplace,
      addictionalInfo,
      gdprConsent,
    } = data;

    if (!email || !password || !firstName || !lastName) {
      throw new BadRequestException(
        "Обов'язкові поля: email, password, firstName, lastName",
      );
    }

    if (password.trim().length === 0) {
      throw new BadRequestException(
        'Пароль не може складатися лише з пробілів',
      );
    }

    const normalizedEmail = normalizeEmail(email);

    const existingUser = await this.findOneByEmail(normalizedEmail);
    if (existingUser) {
      throw new BadRequestException('Користувач із таким email вже існує');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const userData: Prisma.UserCreateInput = {
      firstName,
      lastName,
      email: normalizedEmail,
      phone: phone || '',
      passwordHash,
      gender: gender || 'Male',
      role: role || Role.user,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date(),
      address: address ?? '',
      gdprConsent: gdprConsent ?? true,
    };

    if (patronymic !== undefined) userData.patronymic = patronymic;
    if (education !== undefined) userData.education = education;
    if (activitiField !== undefined) userData.activitiField = activitiField;
    if (workplace !== undefined) userData.workplace = workplace;
    if (addictionalInfo !== undefined) {
      userData.addictionalInfo = addictionalInfo;
    }

    try {
      return await this.prisma.user.create({
        omit: { passwordHash: true },
        data: userData,
      });
    } catch (error: unknown) {
      if (isUniqueEmailError(error)) {
        throw new BadRequestException('Користувач із таким email вже існує');
      }
      throw error;
    }
  }

  async update(
    id: number,
    data: UpdateUserDto,
    actorUserId?: number,
  ): Promise<SafeUser> {
    if (
      actorUserId !== undefined &&
      actorUserId === id &&
      data.role !== undefined &&
      data.role !== Role.admin
    ) {
      throw new BadRequestException(
        'Не можна змінити власну роль адміністратора',
      );
    }

    const existing = await this.findOneById(id);
    if (!existing) {
      throw new NotFoundException('User not found');
    }

    if (
      existing.role === Role.admin &&
      data.role !== undefined &&
      data.role !== Role.admin
    ) {
      const adminCount = await this.prisma.user.count({
        where: { role: Role.admin },
      });
      if (adminCount <= 1) {
        throw new BadRequestException(
          'У системі має залишитися щонайменше один адміністратор',
        );
      }
    }

    const normalizedEmail =
      data.email !== undefined ? normalizeEmail(data.email) : undefined;

    if (normalizedEmail && normalizedEmail !== normalizeEmail(existing.email)) {
      const emailOwner = await this.findOneByEmail(normalizedEmail);
      if (emailOwner && emailOwner.id !== id) {
        throw new BadRequestException('Користувач із таким email вже існує');
      }
    }

    const updateData: Prisma.UserUpdateInput = {};

    if (data.firstName !== undefined) updateData.firstName = data.firstName;
    if (data.lastName !== undefined) updateData.lastName = data.lastName;
    if (data.patronymic !== undefined) updateData.patronymic = data.patronymic;
    if (normalizedEmail !== undefined) updateData.email = normalizedEmail;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.dateOfBirth !== undefined) {
      updateData.dateOfBirth = new Date(data.dateOfBirth);
    }
    if (data.gender !== undefined) updateData.gender = data.gender;
    if (data.address !== undefined) updateData.address = data.address;
    if (data.education !== undefined) updateData.education = data.education;
    if (data.activitiField !== undefined) {
      updateData.activitiField = data.activitiField;
    }
    if (data.workplace !== undefined) updateData.workplace = data.workplace;
    if (data.addictionalInfo !== undefined) {
      updateData.addictionalInfo = data.addictionalInfo;
    }
    if (data.role !== undefined) updateData.role = data.role;

    if (data.password !== undefined) {
      if (data.password.trim().length === 0) {
        throw new BadRequestException(
          'Пароль не може складатися лише з пробілів',
        );
      }
      const salt = await bcrypt.genSalt(10);
      updateData.passwordHash = await bcrypt.hash(data.password, salt);
    }

    try {
      return await this.prisma.user.update({
        where: { id },
        omit: { passwordHash: true },
        data: updateData,
      });
    } catch (error: unknown) {
      if (isUniqueEmailError(error)) {
        throw new BadRequestException('Користувач із таким email вже існує');
      }
      throw error;
    }
  }

  async remove(id: number, actorUserId?: number): Promise<SafeUser> {
    if (actorUserId !== undefined && actorUserId === id) {
      throw new BadRequestException('Не можна видалити власний акаунт');
    }

    const user = await this.findOneById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.role === Role.admin) {
      const adminCount = await this.prisma.user.count({
        where: { role: Role.admin },
      });
      if (adminCount <= 1) {
        throw new BadRequestException(
          'У системі має залишитися щонайменше один адміністратор',
        );
      }
    }

    return this.prisma.user.delete({
      where: { id },
      omit: { passwordHash: true },
    });
  }
}
