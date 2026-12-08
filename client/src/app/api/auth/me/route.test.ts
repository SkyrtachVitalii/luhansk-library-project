/** @jest-environment node */

import { GET } from './route';

const cookiesGetMock = jest.fn();

jest.mock('next/headers', () => ({
  cookies: jest.fn(async () => ({
    get: cookiesGetMock,
  })),
}));

describe('GET /api/auth/me', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('returns null user immediately without calling backend when token cookie is absent', async () => {
    cookiesGetMock.mockReturnValue(undefined);

    const res = await GET();
    const body = (await res.json()) as {
      user: unknown;
      isAuthenticated: boolean;
    };

    expect(res.status).toBe(200);
    expect(body).toEqual({ user: null, isAuthenticated: false });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('proxies to backend when token cookie is present', async () => {
    cookiesGetMock.mockReturnValue({ value: 'valid-jwt' });
    (global.fetch as jest.Mock).mockResolvedValue({
      status: 200,
      ok: true,
      json: async () => ({
        user: { id: 1, email: 'admin@test.com', role: 'admin' },
        isAuthenticated: true,
      }),
    });

    const res = await GET();
    const body = (await res.json()) as {
      user: { id: number; email: string; role: string };
      isAuthenticated: boolean;
    };

    expect(res.status).toBe(200);
    expect(body.isAuthenticated).toBe(true);
    expect(body.user.email).toBe('admin@test.com');
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/auth\/me$/),
      expect.objectContaining({
        method: 'GET',
        headers: { Cookie: 'token=valid-jwt' },
        cache: 'no-store',
      }),
    );
  });

  it('clears cookie and returns null user when backend responds with 401', async () => {
    cookiesGetMock.mockReturnValue({ value: 'expired-jwt' });
    (global.fetch as jest.Mock).mockResolvedValue({
      status: 401,
      ok: false,
    });

    const res = await GET();
    const body = (await res.json()) as {
      user: unknown;
      isAuthenticated: boolean;
    };

    expect(res.status).toBe(200);
    expect(body).toEqual({ user: null, isAuthenticated: false });
    expect(res.cookies.get('token')?.value).toBe('');
  });
});
