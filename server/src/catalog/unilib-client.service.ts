import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as Firebird from 'node-firebird';
import type { Database, Options, Transaction } from 'node-firebird';
import { parseUnilibDsn } from './unilib-dsn';
import type { UnilibConnectionConfig } from './catalog.types';

type BlobLoader = (
  callback: (
    err: Error | null,
    name: string,
    eventEmitter: NodeJS.EventEmitter,
  ) => void,
) => void;

const TEXT_BLOB_KEYS = new Set(['memo', 'ftp', 'data', 'url']);

function isBlobLoader(value: unknown): value is BlobLoader {
  return typeof value === 'function';
}

function readBlobToBuffer(loader: BlobLoader): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    loader((err, _name, emitter) => {
      if (err) {
        reject(err);
        return;
      }

      const chunks: Buffer[] = [];
      emitter.on('data', (chunk: Buffer | string) => {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      });
      emitter.once('end', () => {
        resolve(Buffer.concat(chunks));
      });
      emitter.once('error', (streamErr: Error) => {
        reject(streamErr);
      });
    });
  });
}

@Injectable()
export class UnilibClientService {
  private readonly logger = new Logger(UnilibClientService.name);

  getConfig(): UnilibConnectionConfig | null {
    try {
      return parseUnilibDsn(process.env);
    } catch (error) {
      this.logger.warn(
        `Invalid UNILIB_DSN configuration: ${error instanceof Error ? error.message : String(error)}`,
      );
      return null;
    }
  }

  isConfigured(): boolean {
    return this.getConfig() !== null;
  }

  private buildOptions(config: UnilibConnectionConfig): Options {
    return {
      host: config.host,
      port: config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      encoding: config.charset,
      lowercase_keys: true,
      blobAsText: false,
      connectTimeout: config.timeoutMs,
      socketTimeout: config.timeoutMs,
      retryConnectionInterval: 0,
    };
  }

  private async withConnection<T>(
    work: (db: Database, config: UnilibConnectionConfig) => Promise<T>,
  ): Promise<T> {
    const config = this.getConfig();
    if (!config) {
      throw new ServiceUnavailableException(
        'Підключення до електронного каталогу UniLib не налаштоване на сервері.',
      );
    }

    let db: Database | null = null;
    try {
      db = await Firebird.attachAsync(this.buildOptions(config));
      return await work(db, config);
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error;
      }
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`UniLib Firebird error: ${message}`);
      throw new ServiceUnavailableException(
        'Електронний каталог UniLib тимчасово недоступний. Спробуйте пізніше.',
      );
    } finally {
      if (db) {
        try {
          await db.detachAsync(true);
        } catch {
          // Ігноруємо помилку закриття вже розірваного сокета
        }
      }
    }
  }

  private async normalizeRow<T extends Record<string, unknown>>(
    row: Record<string, unknown>,
  ): Promise<T> {
    const normalized: Record<string, unknown> = {};

    for (const [rawKey, rawVal] of Object.entries(row)) {
      const key = rawKey.toLowerCase();
      if (isBlobLoader(rawVal)) {
        const buffer = await readBlobToBuffer(rawVal);
        normalized[key] = TEXT_BLOB_KEYS.has(key)
          ? buffer.toString('utf8')
          : buffer;
      } else {
        normalized[key] = rawVal;
      }
    }

    return normalized as T;
  }

  async query<T extends Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    return this.withConnection(async (db) => {
      const rows = await db.queryAsync<Record<string, unknown>>(sql, params);
      const resolved: T[] = [];
      for (const row of rows) {
        resolved.push(await this.normalizeRow<T>(row));
      }
      return resolved;
    });
  }

  async queryOne<T extends Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async executeTransaction<T>(
    work: (tx: Transaction) => Promise<T>,
  ): Promise<T> {
    return this.withConnection(async (db) =>
      db.withTransaction(async (tx) => work(tx)),
    );
  }

  async ping(): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
    const config = this.getConfig();
    if (!config) {
      return {
        ok: false,
        latencyMs: 0,
        error: 'UNILIB_DSN не налаштовано.',
      };
    }

    const startedAt = Date.now();
    let db: Database | null = null;
    try {
      db = await Firebird.attachAsync(this.buildOptions(config));
      await db.queryAsync('SELECT 1 AS OK FROM RDB$DATABASE');
      return {
        ok: true,
        latencyMs: Date.now() - startedAt,
      };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - startedAt,
        error: error instanceof Error ? error.message : String(error),
      };
    } finally {
      if (db) {
        try {
          await db.detachAsync(true);
        } catch {
          // ignore
        }
      }
    }
  }
}
