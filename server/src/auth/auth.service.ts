import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { SafeUser, UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { JwtPayload } from './auth.types';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  /**
   * Публічна реєстрація. Поле `role` відсутнє в RegisterDto і додатково
   * примусово фіксується як `Role.user`, щоб унеможливити ескалацію прав.
   */
  async register(data: RegisterDto): Promise<SafeUser> {
    const {
      firstName,
      lastName,
      patronymic,
      email,
      password,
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

    return this.usersService.create({
      firstName,
      lastName,
      patronymic,
      email,
      password,
      phone,
      dateOfBirth,
      gender,
      address,
      education,
      activitiField,
      workplace,
      addictionalInfo,
      gdprConsent,
      role: Role.user,
    });
  }

  async login(loginDto: LoginDto): Promise<{ user: SafeUser; token: string }> {
    const user = await this.usersService.findOneByEmail(loginDto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(loginDto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: JwtPayload = { userId: user.id, role: user.role };
    const token = await this.jwtService.signAsync(payload);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash: _, ...result } = user;

    return {
      user: result,
      token,
    };
  }
}
