import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { UsersService, SafeUser } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  DeleteUserResponseDto,
  SafeUserDto,
  UserMutationResponseDto,
} from './dto/user-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ActiveAdminGuard } from '../auth/guards/active-admin.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/auth.types';

/**
 * Уся тека користувачів закрита ланцюгом AuthGuard + RolesGuard(@Roles(Role.admin))
 * + ActiveAdminGuard на рівні контролера:
 * 1. Анонімний доступ відсікається (401).
 * 2. Читач (`user`) і менеджер (`manager`) відсікаються ще на рівні JWT (403)
 *    без запиту в Neon.
 * 3. Для `admin` додатково виконується жива перевірка в БД через ActiveAdminGuard,
 *    щоб понижений або видалений адмін миттєво втрачав права.
 */
@ApiTags('Users (Admin)')
@ApiBearerAuth('bearer')
@ApiCookieAuth('cookie')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({
  description: 'Доступ лише для активного адміністратора (admin)',
})
@UseGuards(AuthGuard, RolesGuard, ActiveAdminGuard)
@Roles(Role.admin)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Список усіх користувачів (без passwordHash)' })
  @ApiOkResponse({ type: SafeUserDto, isArray: true })
  async getAllUsers(): Promise<SafeUser[]> {
    return this.usersService.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Отримання користувача за ID' })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: SafeUserDto })
  @ApiBadRequestResponse({ description: 'Некоректний числовий ID' })
  @ApiNotFoundResponse({ description: 'User not found' })
  async getUserById(@Param('id', ParseIntPipe) id: number): Promise<SafeUser> {
    const user = await this.usersService.findOneById(id);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  @Post()
  @ApiOperation({
    summary: 'Створення користувача адміністратором з вибором ролі',
  })
  @ApiCreatedResponse({ type: UserMutationResponseDto })
  @ApiBadRequestResponse({
    description: 'Невалідні дані або користувач із таким email вже існує',
  })
  async createUser(
    @Body() createUserDto: CreateUserDto,
  ): Promise<{ message: string; user: SafeUser }> {
    const user = await this.usersService.create(createUserDto);
    return { message: 'Користувача успішно створено', user };
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Оновлення даних, ролі або пароля користувача',
    description:
      'Забороняє самозниження власної ролі адміністратора та пониження останнього адміністратора.',
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: UserMutationResponseDto })
  @ApiBadRequestResponse({
    description:
      'Невалідні дані, дублікат email або порушення правил ролі адміна',
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  async updateUser(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateUserDto: UpdateUserDto,
    @CurrentUser() currentUser?: JwtPayload,
  ): Promise<{ message: string; user: SafeUser }> {
    const user = await this.usersService.update(
      id,
      updateUserDto,
      currentUser?.userId,
    );
    return { message: 'Дані користувача оновлено', user };
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Видалення користувача',
    description:
      'Забороняє видалення власного акаунта або останнього адміністратора системи.',
  })
  @ApiParam({ name: 'id', type: Number, example: 1 })
  @ApiOkResponse({ type: DeleteUserResponseDto })
  @ApiBadRequestResponse({
    description:
      'Не можна видалити власний акаунт або останнього адміністратора',
  })
  @ApiNotFoundResponse({ description: 'User not found' })
  async deleteUser(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() currentUser?: JwtPayload,
  ): Promise<{ message: string }> {
    await this.usersService.remove(id, currentUser?.userId);
    return { message: 'User deleted successfully' };
  }
}
