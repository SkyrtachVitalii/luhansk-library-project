/* eslint-disable @typescript-eslint/unbound-method */
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Role, User } from '@prisma/client';
import { ActiveAdminGuard } from './active-admin.guard';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../../prisma/prisma.mock';
import type { JwtPayload } from '../auth.types';

interface MockRequest {
  user?: JwtPayload;
}

const createContext = (request: MockRequest): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  }) as unknown as ExecutionContext;

describe('ActiveAdminGuard', () => {
  let guard: ActiveAdminGuard;
  let prisma: MockPrismaService;

  beforeEach(() => {
    prisma = createMockPrismaService();
    guard = new ActiveAdminGuard(prisma);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('allows access when user exists in DB and still has admin role', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 1,
      role: Role.admin,
    } as unknown as User);

    await expect(
      guard.canActivate(
        createContext({ user: { userId: 1, role: Role.admin } }),
      ),
    ).resolves.toBe(true);
    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      select: { id: true, role: true },
    });
  });

  it('throws ForbiddenException when request.user is missing', async () => {
    await expect(guard.canActivate(createContext({}))).rejects.toThrow(
      new ForbiddenException('Forbidden: admin access required'),
    );
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  it('throws ForbiddenException when admin user was deleted from DB', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        createContext({ user: { userId: 99, role: Role.admin } }),
      ),
    ).rejects.toThrow(
      new ForbiddenException('Forbidden: admin access revoked'),
    );
  });

  it('throws ForbiddenException when admin user was demoted in DB', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 5,
      role: Role.manager,
    } as unknown as User);

    await expect(
      guard.canActivate(
        createContext({ user: { userId: 5, role: Role.admin } }),
      ),
    ).rejects.toThrow(
      new ForbiddenException('Forbidden: admin access revoked'),
    );
  });
});
