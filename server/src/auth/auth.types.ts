import { Role } from '@prisma/client';
import type { Request } from 'express';

export interface JwtPayload {
  userId: number;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: JwtPayload;
}
