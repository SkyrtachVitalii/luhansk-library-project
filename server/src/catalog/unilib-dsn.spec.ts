import { parseUnilibDsn } from './unilib-dsn';

describe('parseUnilibDsn', () => {
  it('returns null when UNILIB_DSN is missing or empty', () => {
    expect(parseUnilibDsn({})).toBeNull();
    expect(parseUnilibDsn({ UNILIB_DSN: '   ' })).toBeNull();
  });

  it('parses standard PDO localhost alias DSN', () => {
    const config = parseUnilibDsn({
      UNILIB_DSN: 'firebird:dbname=localhost:unilib;charset=utf8',
      UNILIB_USER_NAME: 'reader',
      UNILIB_PASSWORD: 'secret',
    });

    expect(config).toEqual({
      host: 'localhost',
      port: 3050,
      database: 'unilib',
      user: 'reader',
      password: 'secret',
      charset: 'UTF8',
      booksDir: null,
      writeStats: false,
      timeoutMs: 8000,
    });
  });

  it('parses host/port and Unix database path', () => {
    const config = parseUnilibDsn({
      UNILIB_DSN:
        'firebird:dbname=10.0.0.15/3051:/unilib/db/libreal.fdb;charset=win1251',
      UNILIB_USER_NAME: 'SYSDBA',
      UNILIB_PASSWORD: 'pwd',
      UNILIB_BOOKS_DIR: '/unilib/ftp/books',
      UNILIB_WRITE_STATS: 'true',
      UNILIB_TIMEOUT_MS: '12000',
    });

    expect(config).toEqual({
      host: '10.0.0.15',
      port: 3051,
      database: '/unilib/db/libreal.fdb',
      user: 'SYSDBA',
      password: 'pwd',
      charset: 'WIN1251',
      booksDir: '/unilib/ftp/books',
      writeStats: true,
      timeoutMs: 12000,
    });
  });

  it('parses Windows drive letter paths in database segment', () => {
    const config = parseUnilibDsn({
      UNILIB_DSN:
        'firebird:dbname=localhost:C:\\unilib\\db\\libreal.fdb;charset=utf8',
      UNILIB_USER_NAME: 'SYSDBA',
      UNILIB_PASSWORD: 'pwd',
    });

    expect(config?.host).toBe('localhost');
    expect(config?.port).toBe(3050);
    expect(config?.database).toBe('C:\\unilib\\db\\libreal.fdb');
  });

  it('throws on malformed DSN without dbname or invalid port', () => {
    expect(() =>
      parseUnilibDsn({ UNILIB_DSN: 'firebird:charset=utf8' }),
    ).toThrow('UNILIB_DSN must contain a dbname=... parameter.');

    expect(() =>
      parseUnilibDsn({ UNILIB_DSN: 'firebird:dbname=localhost/abc:unilib' }),
    ).toThrow('Invalid Firebird port');
  });
});
