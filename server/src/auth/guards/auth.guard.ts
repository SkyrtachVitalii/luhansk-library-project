import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

interface RequestWithUser extends Request {
  user?: { userId: number; role: string };
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwtService: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const token = this.extractTokenFromRequest(request);

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    try {
      const payload = await this.jwtService.verifyAsync<{
        userId: number;
        role: string;
      }>(token, {
        secret: process.env.JWT_SECRET || 'fallback_secret_key',
      });
      request.user = payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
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

/**
 * Запасний розбір, якщо cookie-parser ще не встиг (або його забули
 * підключити в одному з двох entrypoint-ів). Next Server Components
 * надсилають саме заголовок `Cookie: token=...`.
 */
export function tokenFromCookieHeader(
  cookieHeader: string | undefined,
): string | undefined {
  if (!cookieHeader) return undefined;

  for (const part of cookieHeader.split(';')) {
    const trimmed = part.trim();
    if (trimmed.startsWith('token=')) {
      return trimmed.slice('token='.length);
    }
  }

  return undefined;
}
