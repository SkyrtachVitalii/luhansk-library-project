/** @jest-environment node */

import { POST } from './route';

describe('POST /api/auth/login', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('sets first-party HttpOnly cookie with 48h maxAge on successful login', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      status: 201,
      ok: true,
      json: async () => ({
        message: 'Logged in successfully',
        user: { id: 1, email: 'admin@test.com', role: 'admin' },
        token: 'signed-jwt-token',
      }),
    });

    const req = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.com', password: 'secret' }),
    });

    const res = await POST(req);
    const body = (await res.json()) as {
      token: string;
      user: { email: string };
    };

    expect(res.status).toBe(200);
    expect(body.token).toBe('signed-jwt-token');
    expect(body.user.email).toBe('admin@test.com');

    const cookie = res.cookies.get('token');
    expect(cookie?.value).toBe('signed-jwt-token');

    const setCookieHeader = res.headers.get('set-cookie') ?? '';
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('Max-Age=172800');
  });

  it('forwards backend error status and does not set cookie on failed login', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      status: 401,
      ok: false,
      json: async () => ({ message: 'Invalid email or password' }),
    });

    const req = new Request('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@test.com', password: 'wrong' }),
    });

    const res = await POST(req);
    const body = (await res.json()) as { message: string };

    expect(res.status).toBe(401);
    expect(body.message).toBe('Invalid email or password');
    expect(res.cookies.get('token')).toBeUndefined();
  });
});
