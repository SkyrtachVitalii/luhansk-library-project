import { ExecutionContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { OptionalAuthGuard } from './optional-auth.guard';
import type { JwtPayload } from '../auth.types';

interface MockRequest {
  cookies?: Record<string, string>;
  headers: {
    cookie?: string;
    authorization?: string;
  };
  user?: JwtPayload;
}

const createExecutionContext = (request: MockRequest): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  }) as unknown as ExecutionContext;

describe('OptionalAuthGuard', () => {
  let guard: OptionalAuthGuard;
  let verifyAsync: jest.Mock;
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeEach(() => {
    verifyAsync = jest.fn();
    const jwtService = { verifyAsync } as unknown as JwtService;
    guard = new OptionalAuthGuard(jwtService);
    process.env.JWT_SECRET = 'test_secret';
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    jest.clearAllMocks();
  });

  it('allows guest requests without a token and sets request.user to undefined', async () => {
    const request: MockRequest = { headers: {} };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
    expect(verifyAsync).not.toHaveBeenCalled();
  });

  it('attaches valid JWT user from cookie', async () => {
    const payload: JwtPayload = { userId: 12, role: Role.user };
    verifyAsync.mockResolvedValue(payload);

    const request: MockRequest = {
      cookies: { token: 'valid-cookie-jwt' },
      headers: {},
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(payload);
  });

  it('attaches valid JWT user from Bearer header', async () => {
    const payload: JwtPayload = { userId: 5, role: Role.manager };
    verifyAsync.mockResolvedValue(payload);

    const request: MockRequest = {
      headers: { authorization: 'Bearer valid-bearer' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual(payload);
  });

  it('allows request as guest when token verification fails', async () => {
    verifyAsync.mockRejectedValue(new Error('invalid signature'));

    const request: MockRequest = {
      headers: { authorization: 'Bearer expired-jwt' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });

  it('allows request as guest when payload role is invalid', async () => {
    verifyAsync.mockResolvedValue({ userId: 1, role: 'unknown' });

    const request: MockRequest = {
      headers: { cookie: 'token=bad-role' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toBeUndefined();
  });
});
