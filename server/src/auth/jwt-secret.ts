export const DEV_FALLBACK_SECRET = 'fallback_secret_key';
export const DEFAULT_JWT_EXPIRES_IN = '48h';
export const DEFAULT_JWT_EXPIRES_IN_SECONDS = 48 * 60 * 60;

const DURATION_UNIT_TO_SECONDS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 60 * 60,
  d: 24 * 60 * 60,
};

/**
 * Повертає секрет для підпису й перевірки JWT.
 * У production / Vercel відсутній JWT_SECRET навмисно призводить до помилки,
 * щоб сервіс не стартував із відомим дефолтним ключем.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret) {
    return secret;
  }

  const isProduction =
    process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  if (isProduction) {
    throw new Error(
      'JWT_SECRET must be set in production / Vercel environment',
    );
  }

  return DEV_FALLBACK_SECRET;
}

/**
 * Парсить TTL JWT у секундах із формату на кшталт `48h`, `2d`, `30m`, `3600s`
 * або цілого числа секунд. За замовчуванням повертає 48 годин (172800 с),
 * щоб admin/manager перелогінювалися кожні 2 дні.
 */
export function parseJwtExpiresInSeconds(raw?: string): number {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) {
    return DEFAULT_JWT_EXPIRES_IN_SECONDS;
  }

  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 ? seconds : DEFAULT_JWT_EXPIRES_IN_SECONDS;
  }

  const match = /^(\d+)([smhd])$/.exec(trimmed);
  if (!match) {
    return DEFAULT_JWT_EXPIRES_IN_SECONDS;
  }

  const amount = Number(match[1]);
  const multiplier = DURATION_UNIT_TO_SECONDS[match[2]];
  if (!Number.isFinite(amount) || amount <= 0 || !multiplier) {
    return DEFAULT_JWT_EXPIRES_IN_SECONDS;
  }

  return amount * multiplier;
}

export function getJwtExpiresInSeconds(): number {
  return parseJwtExpiresInSeconds(process.env.JWT_EXPIRES_IN);
}

export function getJwtCookieMaxAgeMs(): number {
  return getJwtExpiresInSeconds() * 1000;
}
