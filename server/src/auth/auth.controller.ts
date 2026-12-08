import { Controller, Post, Get, Body, Res, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import {
  AuthMeResponseDto,
  LoginResponseDto,
  LogoutResponseDto,
  RegisterResponseDto,
} from './dto/auth-response.dto';
import { AuthGuard } from './guards/auth.guard';
import { CurrentUser } from './decorators/current-user.decorator';
import type { JwtPayload } from './auth.types';
import { getJwtCookieMaxAgeMs } from './jwt-secret';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Post('register')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @ApiOperation({
    summary: 'Реєстрація нового читача',
    description:
      'Публічна реєстрація з примусовою роллю `user`. Поле `role` ігнорується `ValidationPipe({ whitelist: true })`.',
  })
  @ApiCreatedResponse({ type: RegisterResponseDto })
  @ApiBadRequestResponse({
    description: 'Невалідні дані або користувач із таким email вже існує',
  })
  @ApiTooManyRequestsResponse({
    description: 'Перевищено ліміт запитів (15 запитів на хвилину)',
  })
  async register(@Body() registerDto: RegisterDto) {
    const user = await this.authService.register(registerDto);
    return { message: 'User registered successfully', user };
  }

  @Post('login')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @ApiOperation({
    summary: 'Автентифікація користувача',
    description:
      'Перевіряє email і пароль, повертає SafeUser + JWT і встановлює httpOnly cookie `token`.',
  })
  @ApiCreatedResponse({ type: LoginResponseDto })
  @ApiBadRequestResponse({
    description: 'Некоректний формат email або порожній пароль',
  })
  @ApiUnauthorizedResponse({ description: 'Invalid email or password' })
  @ApiTooManyRequestsResponse({
    description: 'Перевищено ліміт запитів (15 запитів на хвилину)',
  })
  async login(
    @Body() loginDto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token } = await this.authService.login(loginDto);

    const isProduction =
      process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

    res.cookie('token', token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: getJwtCookieMaxAgeMs(),
    });

    return { message: 'Logged in successfully', user, token };
  }

  @Post('logout')
  @ApiOperation({ summary: 'Вихід із системи (очищення cookie `token`)' })
  @ApiCreatedResponse({ type: LogoutResponseDto })
  logout(@Res({ passthrough: true }) res: Response) {
    const isProduction =
      process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    res.clearCookie('token', {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
    });
    return { message: 'Logged out successfully' };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('cookie')
  @ApiOperation({
    summary: 'Отримання профілю поточного автентифікованого користувача',
  })
  @ApiOkResponse({ type: AuthMeResponseDto })
  @ApiUnauthorizedResponse({
    description: 'Authentication required / Invalid or expired token',
  })
  async getMe(@CurrentUser() currentUser?: JwtPayload) {
    const userId = currentUser?.userId;
    if (!userId) {
      return { user: null, isAuthenticated: false };
    }

    const user = await this.usersService.findOneById(Number(userId));
    if (!user) {
      return { user: null, isAuthenticated: false };
    }

    return { user, isAuthenticated: true };
  }
}
