import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UsersService } from '../users/users.service.js';
import * as bcrypt from 'bcryptjs';
import { CreateUserDto } from '../users/dto/create-user.dto.js';
import { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
  ) {}

  /**
   * Публічна реєстрація. `role` з тіла запиту свідомо відкидається, інакше
   * будь-хто зміг би зареєструватися адміністратором — роль призначає лише
   * admin через POST /users.
   */
  async register(data: CreateUserDto) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { role: _, ...safeData } = data;
    return this.usersService.create(safeData);
  }

  async login(loginDto: LoginDto) {
    const user = await this.usersService.findOneByEmail(loginDto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(loginDto.password, user.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload = { userId: user.id, role: user.role };
    const token = await this.jwtService.signAsync(payload);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { passwordHash: _, ...result } = user;

    return {
      user: result,
      token,
    };
  }
}
