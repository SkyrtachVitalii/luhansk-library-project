import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { getJwtSecret } from '../jwt-secret';
import type { AuthenticatedRequest, JwtPayload } from '../auth.types';
import { tokenFromCookieHeader } from './auth.guard';

const VALID_ROLES = new Set<string>(Object.values(Role));

/**
 * М'який JWT-гард для публічних маршрутів із розширенням прав для авторизованих користувачів.
 * Якщо токен відсутній або невалідний — запит проходить як гостьовий (`request.user = undefined`).
 */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.extractTokenFromRequest(request);

    if (!token) {
      request.user = undefined;
      return true;
    }

    try {
      const secret = getJwtSecret();
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret,
      });

      if (
        typeof payload.userId === 'number' &&
        Number.isInteger(payload.userId) &&
        typeof payload.role === 'string' &&
        VALID_ROLES.has(payload.role)
      ) {
        request.user = payload;
      } else {
        request.user = undefined;
      }
    } catch {
      request.user = undefined;
    }

    return true;
  }

  private extractTokenFromRequest(request: Request): string | undefined {
    const cookies = request.cookies as Record<string, string> | undefined;
    if (cookies?.token) {
      return cookies.token;
    }

    const fromHeader = tokenFromCookieHeader(request.headers.cookie);
    if (fromHeader) {
      return fromHeader;
    }

    const authorization = request.headers.authorization;
    if (!authorization) return undefined;

    const [type, token] = authorization.split(' ');
    return type === 'Bearer' ? token : undefined;
  }
}
