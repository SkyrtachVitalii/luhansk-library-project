import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { Writable } from 'node:stream';
import { Client as FtpClient } from 'basic-ftp';
import { UnilibClientService } from './unilib-client.service';
import {
  assertSafeSqlIdentifier,
  UnilibUnfService,
} from './unilib-unf.service';
import type { DownloadableFileResult } from './catalog.types';

interface FileMetaRow extends Record<string, unknown> {
  access_meth: string | null;
  data: string | null;
  url: string | null;
  f_indicator: string | null;
  recno2: number;
}

interface OptionsFtpRow extends Record<string, unknown> {
  ftp: string | Buffer | null;
}

const MIME_BY_EXT: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.djvu': 'image/vnd.djvu',
  '.epub': 'application/epub+zip',
  '.doc': 'application/msword',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
};

function sanitizeDisplayFilename(rawName: string, fallback: string): string {
  const base = path
    .basename(rawName)
    .replace(/[\r\n"]/g, '')
    .trim();
  return base || fallback;
}

function parseFtpConfig(rawMemo: string): {
  host: string;
  user: string;
  password: string;
  localDir?: string;
} {
  const map = new Map<string, string>();
  for (const line of rawMemo.split(/\r?\n/)) {
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim().toLowerCase();
    const val = line.slice(eqIndex + 1).trim();
    map.set(key, val);
  }

  const host = map.get('host');
  if (!host) {
    throw new ServiceUnavailableException(
      'FTP-конфігурація сховища електронної бібліотеки не налаштована.',
    );
  }

  return {
    host,
    user: map.get('username') || 'anonymous',
    password: map.get('passwd') || '',
    localDir: map.get('localdir') || undefined,
  };
}

@Injectable()
export class UnilibFilesService {
  private readonly logger = new Logger(UnilibFilesService.name);

  constructor(
    private readonly unilibClient: UnilibClientService,
    private readonly unfService: UnilibUnfService,
  ) {}

  async downloadElectronicFile(recno: number): Promise<DownloadableFileResult> {
    if (!Number.isInteger(recno) || recno <= 0) {
      throw new NotFoundException('Електронний файл не знайдено.');
    }

    const unf856f = await this.unfService.getUnfField('856', 'f');
    if (!unf856f) {
      throw new NotFoundException(
        'Метадані електронних ресурсів (856f) недоступні.',
      );
    }

    const subTable = assertSafeSqlIdentifier(unf856f.target.fieldType);
    const parentTable = assertSafeSqlIdentifier(unf856f.target.tableName);
    const fieldNum = Number(unf856f.target.fieldNum);

    if (!Number.isInteger(fieldNum)) {
      throw new NotFoundException('Некоректна конфігурація поля 856f.');
    }

    const row = await this.unilibClient.queryOne<FileMetaRow>(
      `SELECT e.ACCESS_METH, b.DATA, e.URL, e.F_INDICATOR, e.RECNO2
       FROM ${subTable} b
       LEFT JOIN ${parentTable} e
         ON b.LINK = e.RECNO_27 AND b.LFIELD = ? AND b.LTABLE = 27
       WHERE b.RECNO = ?
         AND e.F_INDICATOR NOT LIKE '_0'
         AND e.F_INDICATOR NOT LIKE '_ '`,
      [fieldNum, recno],
    );

    if (!row || String(row.access_meth ?? '').trim() !== 'l-ftp') {
      throw new NotFoundException('Електронний документ не знайдено.');
    }

    const originalName = String(row.data ?? '').trim();
    const ext = path.extname(originalName).toLowerCase();
    const safeExt = /^\.[a-z0-9]{1,8}$/.test(ext) ? ext : '.pdf';
    const storageFilename = `${recno}${safeExt}`;
    const displayFilename = sanitizeDisplayFilename(
      originalName,
      storageFilename,
    );
    const mimeType = MIME_BY_EXT[safeExt] ?? 'application/octet-stream';
    const recno2 = Number(row.recno2);

    const config = this.unilibClient.getConfig();
    if (config?.booksDir) {
      const resolvedRoot = path.resolve(config.booksDir);
      const localPath = path.resolve(resolvedRoot, storageFilename);
      if (localPath.startsWith(resolvedRoot + path.sep)) {
        try {
          const buffer = await fs.readFile(localPath);
          return { buffer, filename: displayFilename, mimeType, recno2 };
        } catch {
          // Якщо локально файл не знайдено — переходимо до FTP
        }
      }
    }

    const ftpRow = await this.unilibClient.queryOne<OptionsFtpRow>(
      `SELECT CAST(MEMO AS VARCHAR(1024)) AS FTP FROM OPTIONS WHERE RECNO = 5`,
    );
    const rawFtp =
      ftpRow?.ftp == null
        ? ''
        : Buffer.isBuffer(ftpRow.ftp)
          ? ftpRow.ftp.toString('utf8')
          : String(ftpRow.ftp);

    if (!rawFtp.trim()) {
      throw new NotFoundException(
        'Шлях до файлу електронної бібліотеки не налаштовано.',
      );
    }

    const ftpConfig = parseFtpConfig(rawFtp);
    const ftp = new FtpClient(8000);
    const chunks: Buffer[] = [];
    const sink = new Writable({
      write(chunk: Buffer | string, _encoding, callback) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        callback();
      },
    });

    try {
      await ftp.access({
        host: ftpConfig.host,
        user: ftpConfig.user,
        password: ftpConfig.password,
        secure: false,
      });

      if (ftpConfig.localDir) {
        await ftp.cd(ftpConfig.localDir);
      }

      await ftp.downloadTo(sink, storageFilename);
      return {
        buffer: Buffer.concat(chunks),
        filename: displayFilename,
        mimeType,
        recno2,
      };
    } catch (error) {
      this.logger.warn(
        `Failed to fetch FTP file ${storageFilename}: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw new NotFoundException(
        'Не вдалося завантажити файл електронної бібліотеки.',
      );
    } finally {
      ftp.close();
    }
  }
}
