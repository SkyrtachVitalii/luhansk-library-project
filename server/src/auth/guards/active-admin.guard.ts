import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedRequest } from '../auth.types';

/**
 * Жива перевірка актуальної ролі адміністратора в БД для критичних
 * операцій керування користувачами (/api/users/*).
 *
 * Має використовуватися після `AuthGuard` і `RolesGuard(@Roles(Role.admin))`:
 * тоді запити від `user`/`manager` відсіюються ще на рівні stateless JWT
 * без пробудження Neon, а видалений або понижений адмін миттєво втрачає доступ.
 */
@Injectable()
export class ActiveAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const userId = request.user?.userId;

    if (!userId) {
      throw new ForbiddenException('Forbidden: admin access required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true },
    });

    if (!user || user.role !== Role.admin) {
      throw new ForbiddenException('Forbidden: admin access revoked');
    }

    return true;
  }
}
