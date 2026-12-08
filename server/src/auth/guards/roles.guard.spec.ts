import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from './roles.guard';

interface MockRequest {
  user?: { userId: number; role?: Role };
}

const createContext = (request: MockRequest): ExecutionContext =>
  ({
    getHandler: () => jest.fn(),
    getClass: () => jest.fn(),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let getAllAndOverrideMock: jest.Mock;

  beforeEach(() => {
    getAllAndOverrideMock = jest.fn();
    const reflector = {
      getAllAndOverride: getAllAndOverrideMock,
    } as unknown as Reflector;
    guard = new RolesGuard(reflector);
  });

  it('allows access when no roles metadata is defined', () => {
    getAllAndOverrideMock.mockReturnValue(undefined);
    expect(guard.canActivate(createContext({}))).toBe(true);
  });

  it('allows admin when admin and manager are permitted', () => {
    getAllAndOverrideMock.mockReturnValue([Role.admin, Role.manager]);
    expect(
      guard.canActivate(
        createContext({ user: { userId: 1, role: Role.admin } }),
      ),
    ).toBe(true);
  });

  it('allows manager when admin and manager are permitted', () => {
    getAllAndOverrideMock.mockReturnValue([Role.admin, Role.manager]);
    expect(
      guard.canActivate(
        createContext({ user: { userId: 2, role: Role.manager } }),
      ),
    ).toBe(true);
  });

  it('throws ForbiddenException for reader role', () => {
    getAllAndOverrideMock.mockReturnValue([Role.admin, Role.manager]);
    expect(() =>
      guard.canActivate(
        createContext({ user: { userId: 3, role: Role.user } }),
      ),
    ).toThrow(
      new ForbiddenException('Forbidden: insufficient role permissions'),
    );
  });

  it('throws ForbiddenException when user is missing on request', () => {
    getAllAndOverrideMock.mockReturnValue([Role.admin]);
    expect(() => guard.canActivate(createContext({}))).toThrow(
      ForbiddenException,
    );
  });
});
