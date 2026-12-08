import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { AuthGuard, tokenFromCookieHeader } from './auth.guard';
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

describe('tokenFromCookieHeader', () => {
  it('returns undefined when the header is missing', () => {
    expect(tokenFromCookieHeader(undefined)).toBeUndefined();
    expect(tokenFromCookieHeader('')).toBeUndefined();
  });

  it('extracts token from a single cookie', () => {
    expect(tokenFromCookieHeader('token=abc.def.ghi')).toBe('abc.def.ghi');
  });

  it('extracts token among other cookies', () => {
    expect(tokenFromCookieHeader('theme=dark; token=abc.def.ghi; sid=1')).toBe(
      'abc.def.ghi',
    );
  });

  it('returns undefined when token cookie is absent', () => {
    expect(tokenFromCookieHeader('theme=dark; sid=1')).toBeUndefined();
  });
});

describe('AuthGuard', () => {
  let guard: AuthGuard;
  let verifyAsync: jest.Mock;
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;

  beforeEach(() => {
    verifyAsync = jest.fn();
    const jwtService = { verifyAsync } as unknown as JwtService;
    guard = new AuthGuard(jwtService);
  });

  afterEach(() => {
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;

    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;

    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;

    jest.clearAllMocks();
  });

  it('throws UnauthorizedException when no token is provided', async () => {
    const request: MockRequest = { headers: {} };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Authentication required'),
    );
    expect(verifyAsync).not.toHaveBeenCalled();
  });

  it('throws UnauthorizedException for non-Bearer Authorization header', async () => {
    const request: MockRequest = {
      headers: { authorization: 'Basic dXNlcjpwYXNz' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Authentication required'),
    );
  });

  it('extracts token from parsed cookies and attaches user payload', async () => {
    process.env.JWT_SECRET = 'test_secret';
    const payload: JwtPayload = { userId: 42, role: Role.admin };
    verifyAsync.mockResolvedValue(payload);

    const request: MockRequest = {
      cookies: { token: 'cookie-jwt' },
      headers: {},
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verifyAsync).toHaveBeenCalledWith('cookie-jwt', {
      secret: 'test_secret',
    });
    expect(request.user).toEqual(payload);
  });

  it('falls back to Cookie header when request.cookies is empty', async () => {
    delete process.env.JWT_SECRET;
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    const payload: JwtPayload = { userId: 7, role: Role.user };
    verifyAsync.mockResolvedValue(payload);

    const request: MockRequest = {
      headers: { cookie: 'lang=uk; token=header-jwt' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verifyAsync).toHaveBeenCalledWith('header-jwt', {
      secret: 'fallback_secret_key',
    });
    expect(request.user).toEqual(payload);
  });

  it('extracts Bearer token from Authorization header', async () => {
    process.env.JWT_SECRET = 'secret-key';
    const payload: JwtPayload = { userId: 10, role: Role.manager };
    verifyAsync.mockResolvedValue(payload);

    const request: MockRequest = {
      headers: { authorization: 'Bearer bearer-jwt' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(verifyAsync).toHaveBeenCalledWith('bearer-jwt', {
      secret: 'secret-key',
    });
    expect(request.user).toEqual(payload);
  });

  it('throws UnauthorizedException when token verification fails', async () => {
    verifyAsync.mockRejectedValue(new Error('jwt expired'));

    const request: MockRequest = {
      headers: { authorization: 'Bearer expired-jwt' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Invalid or expired token'),
    );
  });

  it('throws UnauthorizedException when payload has invalid role', async () => {
    process.env.JWT_SECRET = 'secret-key';
    verifyAsync.mockResolvedValue({ userId: 10, role: 'superadmin' });

    const request: MockRequest = {
      headers: { authorization: 'Bearer bad-role-jwt' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(
      new UnauthorizedException('Invalid or expired token'),
    );
  });

  it('propagates missing JWT_SECRET error in production instead of masking as 401', async () => {
    delete process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';

    const request: MockRequest = {
      headers: { authorization: 'Bearer some-jwt' },
    };
    const context = createExecutionContext(request);

    await expect(guard.canActivate(context)).rejects.toThrow(
      'JWT_SECRET must be set in production / Vercel environment',
    );
    expect(verifyAsync).not.toHaveBeenCalled();
  });
});
