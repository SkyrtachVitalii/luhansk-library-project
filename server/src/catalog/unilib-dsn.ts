import type { SupportedCharacterSet } from 'node-firebird';
import type { UnilibConnectionConfig } from './catalog.types';

const DEFAULT_FIREBIRD_PORT = 3050;
const DEFAULT_TIMEOUT_MS = 8000;

const SUPPORTED_CHARSETS = new Set<SupportedCharacterSet>([
  'NONE',
  'CP943C',
  'DOS737',
  'DOS775',
  'DOS858',
  'DOS862',
  'DOS864',
  'DOS866',
  'DOS869',
  'GB18030',
  'GBK',
  'ISO8859_1',
  'ISO8859_2',
  'ISO8859_3',
  'ISO8859_4',
  'ISO8859_5',
  'ISO8859_6',
  'ISO8859_7',
  'ISO8859_8',
  'ISO8859_9',
  'ISO8859_13',
  'KOI8R',
  'KOI8U',
  'TIS620',
  'UTF8',
  'WIN1251',
  'WIN1252',
  'WIN1253',
  'WIN1254',
  'WIN1255',
  'WIN1256',
  'WIN1257',
  'WIN1258',
  'WIN_1258',
]);

function normalizeCharset(rawCharset?: string): SupportedCharacterSet {
  if (!rawCharset) {
    return 'UTF8';
  }

  const normalized = rawCharset
    .trim()
    .toUpperCase()
    .replace(/-/g, '') as SupportedCharacterSet;

  if (SUPPORTED_CHARSETS.has(normalized)) {
    return normalized;
  }

  return 'UTF8';
}

function parseDbnameSegment(dbname: string): {
  host: string;
  port: number;
  database: string;
} {
  const trimmed = dbname.trim();
  const firstColon = trimmed.indexOf(':');

  if (firstColon === -1) {
    return {
      host: 'localhost',
      port: DEFAULT_FIREBIRD_PORT,
      database: trimmed,
    };
  }

  const hostAndPort = trimmed.slice(0, firstColon).trim();
  const database = trimmed.slice(firstColon + 1).trim();

  if (!database) {
    throw new Error('UNILIB_DSN must specify a database name or path.');
  }

  const slashIdx = hostAndPort.indexOf('/');
  if (slashIdx === -1) {
    return {
      host: hostAndPort || 'localhost',
      port: DEFAULT_FIREBIRD_PORT,
      database,
    };
  }

  const host = hostAndPort.slice(0, slashIdx).trim() || 'localhost';
  const portRaw = hostAndPort.slice(slashIdx + 1).trim();
  const port = Number.parseInt(portRaw, 10);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid Firebird port in UNILIB_DSN: "${portRaw}".`);
  }

  return { host, port, database };
}

/**
 * Розбирає змінні оточення UniLib (`UNILIB_DSN`, `UNILIB_USER_NAME`, `UNILIB_PASSWORD`,
 * `UNILIB_BOOKS_DIR`, `UNILIB_WRITE_STATS`, `UNILIB_TIMEOUT_MS`).
 *
 * Повертає `null`, якщо `UNILIB_DSN` не заданий — у такому разі бекенд працює в
 * деградованому режимі без падіння основного порталу.
 */
export function parseUnilibDsn(
  env: NodeJS.ProcessEnv = process.env,
): UnilibConnectionConfig | null {
  const rawDsn = env.UNILIB_DSN?.trim();
  if (!rawDsn) {
    return null;
  }

  const withoutPrefix = rawDsn.replace(/^firebird:/i, '');
  const parts = withoutPrefix
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);

  const params = new Map<string, string>();
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex).trim().toLowerCase();
    const val = part.slice(eqIndex + 1).trim();
    params.set(key, val);
  }

  const dbname = params.get('dbname');
  if (!dbname) {
    throw new Error('UNILIB_DSN must contain a dbname=... parameter.');
  }

  const { host, port, database } = parseDbnameSegment(dbname);
  const charset = normalizeCharset(params.get('charset'));

  const timeoutRaw = env.UNILIB_TIMEOUT_MS?.trim();
  const parsedTimeout = timeoutRaw ? Number.parseInt(timeoutRaw, 10) : NaN;
  const timeoutMs =
    Number.isInteger(parsedTimeout) && parsedTimeout >= 500
      ? parsedTimeout
      : DEFAULT_TIMEOUT_MS;

  const booksDir = env.UNILIB_BOOKS_DIR?.trim() || null;
  const writeStats = env.UNILIB_WRITE_STATS?.trim().toLowerCase() === 'true';

  return {
    host,
    port,
    database,
    user: env.UNILIB_USER_NAME?.trim() || 'SYSDBA',
    password: env.UNILIB_PASSWORD ?? '',
    charset,
    booksDir,
    writeStats,
    timeoutMs,
  };
}
