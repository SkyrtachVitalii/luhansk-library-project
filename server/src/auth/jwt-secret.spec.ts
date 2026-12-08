import {
  DEFAULT_JWT_EXPIRES_IN_SECONDS,
  DEV_FALLBACK_SECRET,
  getJwtCookieMaxAgeMs,
  getJwtExpiresInSeconds,
  getJwtSecret,
  parseJwtExpiresInSeconds,
} from './jwt-secret';

describe('getJwtSecret and JWT TTL helpers', () => {
  const originalSecret = process.env.JWT_SECRET;
  const originalExpiresIn = process.env.JWT_EXPIRES_IN;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;

  afterEach(() => {
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;

    if (originalExpiresIn === undefined) delete process.env.JWT_EXPIRES_IN;
    else process.env.JWT_EXPIRES_IN = originalExpiresIn;

    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;

    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  });

  it('returns trimmed JWT_SECRET when set', () => {
    process.env.JWT_SECRET = '  my-prod-secret  ';
    process.env.NODE_ENV = 'production';
    expect(getJwtSecret()).toBe('my-prod-secret');
  });

  it('returns DEV_FALLBACK_SECRET in non-production when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;
    process.env.NODE_ENV = 'test';
    delete process.env.VERCEL;
    expect(getJwtSecret()).toBe(DEV_FALLBACK_SECRET);
  });

  it('throws in production when JWT_SECRET is missing', () => {
    delete process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    delete process.env.VERCEL;
    expect(() => getJwtSecret()).toThrow(
      'JWT_SECRET must be set in production / Vercel environment',
    );
  });

  it('throws on Vercel when JWT_SECRET is empty', () => {
    process.env.JWT_SECRET = '   ';
    process.env.NODE_ENV = 'development';
    process.env.VERCEL = '1';
    expect(() => getJwtSecret()).toThrow(
      'JWT_SECRET must be set in production / Vercel environment',
    );
  });

  it('defaults JWT expiration to 48 hours (172800s)', () => {
    delete process.env.JWT_EXPIRES_IN;
    expect(getJwtExpiresInSeconds()).toBe(48 * 60 * 60);
    expect(getJwtCookieMaxAgeMs()).toBe(48 * 60 * 60 * 1000);
  });

  it('parses duration strings and integer seconds for JWT_EXPIRES_IN', () => {
    expect(parseJwtExpiresInSeconds('2d')).toBe(48 * 60 * 60);
    expect(parseJwtExpiresInSeconds('12h')).toBe(12 * 60 * 60);
    expect(parseJwtExpiresInSeconds('30m')).toBe(30 * 60);
    expect(parseJwtExpiresInSeconds('90s')).toBe(90);
    expect(parseJwtExpiresInSeconds('3600')).toBe(3600);
  });

  it('falls back to 48h for invalid or non-positive durations', () => {
    expect(parseJwtExpiresInSeconds('0h')).toBe(DEFAULT_JWT_EXPIRES_IN_SECONDS);
    expect(parseJwtExpiresInSeconds('-5h')).toBe(
      DEFAULT_JWT_EXPIRES_IN_SECONDS,
    );
    expect(parseJwtExpiresInSeconds('invalid')).toBe(
      DEFAULT_JWT_EXPIRES_IN_SECONDS,
    );
  });
});
