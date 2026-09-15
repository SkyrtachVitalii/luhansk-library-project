import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  ParseIntPipe,
  UseGuards,
} from '@nestjs/common';
import { UsersService, SafeUser } from './users.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { AuthGuard } from '../auth/guards/auth.guard.js';
import { AdminGuard } from '../auth/guards/admin.guard.js';

/**
 * Уся тека користувачів закрита парою AuthGuard + AdminGuard на рівні
 * контролера: анонімний доступ неможливий, а читач і менеджер не бачать
 * чужих ПІБ, телефонів і адрес. Публічна реєстрація живе окремо —
 * POST /auth/register. Роль призначає лише admin через POST /users.
 *
 * Це збігається з UI: у меню менеджера пункту «Користувачі» немає, а proxy
 * редіректить `/admin/all-users` на `/admin/all-posts`.
 */
@UseGuards(AuthGuard, AdminGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async getAllUsers(): Promise<SafeUser[]> {
    return this.usersService.findAll();
  }

  @Post()
  async createUser(
    @Body() createUserDto: CreateUserDto,
  ): Promise<{ message: string; user: SafeUser }> {
    const user = await this.usersService.create(createUserDto);
    return { message: 'Користувача успішно створено', user };
  }

  @Delete(':id')
  async deleteUser(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ message: string }> {
    await this.usersService.remove(id);
    return { message: 'User deleted successfully' };
  }
}
