/** @jest-environment node */

import { NextRequest } from 'next/server';
import { getProxyJwtSecret, proxy } from './proxy';

const jwtVerifyMock = jest.fn();

jest.mock('jose', () => ({
  jwtVerify: (...args: unknown[]) => jwtVerifyMock(...args),
}));

function buildRequest(path: string, token?: string): NextRequest {
  const headers = token ? { cookie: `token=${token}` } : undefined;
  return new NextRequest(`http://localhost:3000${path}`, { headers });
}

describe('proxy middleware', () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'test-secret';
    delete process.env.VERCEL;
    consoleErrorSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;

    if (originalNodeEnv === undefined) {
      delete (process.env as Record<string, string | undefined>).NODE_ENV;
    } else {
      (process.env as Record<string, string | undefined>).NODE_ENV =
        originalNodeEnv;
    }

    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  });

  it('returns null from getProxyJwtSecret in production when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;
    (process.env as Record<string, string | undefined>).NODE_ENV = 'production';
    expect(getProxyJwtSecret()).toBeNull();
  });

  it('redirects to / when token cookie is missing', async () => {
    const res = await proxy(buildRequest('/admin'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/');
    expect(jwtVerifyMock).not.toHaveBeenCalled();
  });

  it('fails closed in production when JWT_SECRET is not set', async () => {
    delete process.env.JWT_SECRET;
    process.env.VERCEL = '1';

    const res = await proxy(buildRequest('/admin', 'some-token'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/');
    expect(jwtVerifyMock).not.toHaveBeenCalled();
  });

  it('redirects reader role to /e-catalog', async () => {
    jwtVerifyMock.mockResolvedValue({ payload: { userId: 5, role: 'user' } });

    const res = await proxy(buildRequest('/admin', 'reader-token'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/e-catalog');
  });

  it('redirects manager away from /admin/all-users to /admin/all-posts', async () => {
    jwtVerifyMock.mockResolvedValue({
      payload: { userId: 2, role: 'manager' },
    });

    const res = await proxy(
      buildRequest('/admin/all-users', 'manager-token'),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/admin/all-posts',
    );
  });

  it('allows admin to access /admin/all-users', async () => {
    jwtVerifyMock.mockResolvedValue({ payload: { userId: 1, role: 'admin' } });

    const res = await proxy(buildRequest('/admin/all-users', 'admin-token'));
    expect(res.status).toBe(200);
  });

  it('redirects manager away from /admin/edit-user/:id to /admin/all-posts', async () => {
    jwtVerifyMock.mockResolvedValue({
      payload: { userId: 2, role: 'manager' },
    });

    const res = await proxy(
      buildRequest('/admin/edit-user/5', 'manager-token'),
    );
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/admin/all-posts',
    );
  });

  it('allows admin to access /admin/edit-user/:id', async () => {
    jwtVerifyMock.mockResolvedValue({ payload: { userId: 1, role: 'admin' } });

    const res = await proxy(buildRequest('/admin/edit-user/5', 'admin-token'));
    expect(res.status).toBe(200);
  });

  it('deletes cookie and redirects to / when verification throws', async () => {
    jwtVerifyMock.mockRejectedValue(new Error('invalid signature'));

    const res = await proxy(buildRequest('/admin', 'bad-token'));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('http://localhost:3000/');
    expect(res.cookies.get('token')?.value).toBe('');
  });
});
