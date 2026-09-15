import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { CreateUserDto } from './dto/create-user.dto.js';

/**
 * Користувач без хеша пароля. Все, що виходить за межі AuthService, має бути
 * саме такого типу — тоді забути `delete user.passwordHash` неможливо, бо
 * компілятор не дасть повернути повний `User` там, де очікується `SafeUser`.
 */
export type SafeUser = Omit<User, 'passwordHash'>;

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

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
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findOneById(id: number): Promise<SafeUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      omit: { passwordHash: true },
    });
  }

  async create(data: CreateUserDto): Promise<SafeUser> {
    const { firstName, lastName, email, password, role, phone, gender } = data;

    if (!email || !password || !firstName || !lastName) {
      throw new BadRequestException(
        "Обов'язкові поля: email, password, firstName, lastName",
      );
    }

    const existingUser = await this.findOneByEmail(email);
    if (existingUser) {
      throw new BadRequestException('Користувач із таким email вже існує');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    return this.prisma.user.create({
      omit: { passwordHash: true },
      data: {
        firstName,
        lastName,
        email,
        phone: phone || '',
        passwordHash,
        gender: gender || 'Male',
        role: role || 'user',
        dateOfBirth: new Date(),
        address: '',
        gdprConsent: true,
      },
    });
  }

  async remove(id: number): Promise<SafeUser> {
    const user = await this.findOneById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.prisma.user.delete({
      where: { id },
      omit: { passwordHash: true },
    });
  }
}
