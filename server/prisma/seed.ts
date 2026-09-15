import dns from 'node:dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);

import { PrismaClient, Prisma } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import sharp from 'sharp';
import { v2 as cloudinary } from 'cloudinary';
import { buildReplacer } from './replace-links';

// --- НАЛАШТУВАННЯ ---
dotenv.config({ path: path.join(__dirname, '../.env') });

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const CLOUDINARY_ROOT_FOLDER = 'library_archive_main';

// Шляхи
const MIGRATION_DIR = path.join(__dirname, '../../migration');
const UPLOAD_DIR = path.join(MIGRATION_DIR, 'upload');
const POSTS_JSON_FILE = path.join(MIGRATION_DIR, 'posts.json');
const OUTPUT_MAP_FILE = path.join(MIGRATION_DIR, 'file_map.json');
const SKIPPED_FILE = path.join(MIGRATION_DIR, 'oversize-skipped.json');
const LOG_FILE = path.join(MIGRATION_DIR, 'migration.log');

// posts.json — експорт phpMyAdmin зі старої MySQL-бази, збережений у UTF-8.
// Канарка нижче страхує від мовчазної підміни кодування джерела: без неї
// неправильно прочитаний архів заллється в базу нечитабельним.
const ENCODING_CANARY = 'Про бібліотеку';

// Безкоштовний план Cloudinary не приймає image/raw більші за 10 МБ.
// upload_large з чанками цього ліміту не обходить.
const CLOUDINARY_MAX_BYTES = 10 * 1024 * 1024;
const COMPRESS_THRESHOLD_BYTES = 8 * 1024 * 1024;
const COMPRESSIBLE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);
const MAX_IMAGE_WIDTH = 2500;

// AGENTS.md: архів імпортується батчами, а не одним махом
const UPLOAD_BATCH_SIZE = 20;

const RAW_EXTENSIONS = new Set([
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.xlsm',
  '.ppt',
  '.pptx',
  '.zip',
  '.rar',
  '.7z',
  '.txt',
  '.csv',
]);

// --reset вмикає руйнівні операції (очищення хмари й таблиці).
// Без нього сід ідемпотентний і безпечний для прода.
const RESET = process.argv.includes('--reset');

// --- ЛОГУВАННЯ ---
const logStream = fs.createWriteStream(LOG_FILE, { flags: 'a' });

type LogLevel = 'INFO' | 'WARN' | 'ERROR';

const log = (level: LogLevel, message: string): void => {
  const line = `[${new Date().toISOString()}] ${level}  ${message}`;
  logStream.write(`${line}\n`);
  console.log(line);
};

const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

// --- ПІДКЛЮЧЕННЯ ---
// Сід — довгий пакетний скрипт, тому йде прямим підключенням повз PgBouncer.
const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('Не задано ані DIRECT_URL, ані DATABASE_URL у server/.env');
}

const pool = new Pool({
  connectionString,
  max: 1,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 15_000,
});
pool.on('error', (error: Error) => {
  log('ERROR', `Помилка простоюючого з'єднання: ${error.message}`);
});

const prisma = new PrismaClient({
  adapter: new PrismaPg(pool),
  log: ['warn', 'error'],
});

// Карта "старий шлях -> Cloudinary URL"
const GLOBAL_FILE_MAP: Record<string, string> = fs.existsSync(OUTPUT_MAP_FILE)
  ? (JSON.parse(fs.readFileSync(OUTPUT_MAP_FILE, 'utf-8')) as Record<
      string,
      string
    >)
  : {};

const SKIPPED_FILES: { path: string; sizeMb: number; reason: string }[] = [];

// --- ТИПИ ---
interface UploadOptions {
  folder: string;
  use_filename: boolean;
  unique_filename: boolean;
  overwrite: boolean;
  resource_type: 'auto' | 'raw' | 'image';
  timeout: number;
}

interface PostItem {
  id?: string | number;
  lang?: string;
  capt?: string;
  title?: string;
  content?: string;
  short?: string;
  menu?: string;
  views?: string | number;
  created_at?: string | number | Date;
  type?: string;
  data?: PostItem[];
  [key: string]: unknown;
}

// --- ДОПОМІЖНІ ФУНКЦІЇ ---
const getAllFiles = (
  dirPath: string,
  arrayOfFiles: string[] = [],
): string[] => {
  if (!fs.existsSync(dirPath)) return arrayOfFiles;

  for (const file of fs.readdirSync(dirPath)) {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, arrayOfFiles);
    } else if (file !== '.DS_Store' && file !== 'Thumbs.db') {
      arrayOfFiles.push(fullPath);
    }
  }
  return arrayOfFiles;
};

const toMb = (bytes: number): number =>
  Math.round((bytes / 1024 / 1024) * 10) / 10;

/**
 * Стискає завелике зображення у тимчасовий файл і повертає шлях до нього.
 * Повертає null, якщо навіть після стиснення файл не влазить у ліміт.
 */
const compressImage = async (
  filePath: string,
  extension: string,
): Promise<string | null> => {
  const tempPath = path.join(
    os.tmpdir(),
    `lib-migration-${Date.now()}-${path.basename(filePath)}`,
  );

  const pipeline = sharp(filePath).resize({
    width: MAX_IMAGE_WIDTH,
    withoutEnlargement: true,
  });

  if (extension === '.png') {
    await pipeline.png({ compressionLevel: 9 }).toFile(tempPath);
  } else {
    await pipeline.jpeg({ quality: 82, mozjpeg: true }).toFile(tempPath);
  }

  const compressedSize = fs.statSync(tempPath).size;
  if (compressedSize > CLOUDINARY_MAX_BYTES) {
    fs.unlinkSync(tempPath);
    return null;
  }

  return tempPath;
};

const uploadWithRetry = async (
  filePath: string,
  options: UploadOptions,
  retries = 3,
): Promise<string | undefined> => {
  try {
    const result = await cloudinary.uploader.upload(filePath, options);
    return result.secure_url;
  } catch (error: unknown) {
    if (retries > 0) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      return uploadWithRetry(filePath, options, retries - 1);
    }
    throw error;
  }
};

/** Обробляє один файл: стискає за потреби, вантажить, пише в карту. */
const processFile = async (filePath: string): Promise<void> => {
  const relativePath = path
    .relative(MIGRATION_DIR, filePath)
    .replace(/\\/g, '/');
  const key = `/${relativePath}`;

  // Ідемпотентність: те, що вже в хмарі, не перезаливаємо
  if (!RESET && GLOBAL_FILE_MAP[key]) return;

  const size = fs.statSync(filePath).size;
  const extension = path.extname(filePath).toLowerCase();
  const isRaw = RAW_EXTENSIONS.has(extension);

  let uploadPath = filePath;
  let tempPath: string | null = null;

  if (size > COMPRESS_THRESHOLD_BYTES) {
    if (COMPRESSIBLE_EXTENSIONS.has(extension)) {
      tempPath = await compressImage(filePath, extension);
      if (!tempPath) {
        SKIPPED_FILES.push({
          path: key,
          sizeMb: toMb(size),
          reason: 'Не влазить у 10 МБ навіть після стиснення',
        });
        log('WARN', `Пропущено (завелике навіть після стиснення): ${key}`);
        return;
      }
      uploadPath = tempPath;
      log(
        'INFO',
        `Стиснуто ${key}: ${toMb(size)} МБ -> ${toMb(fs.statSync(tempPath).size)} МБ`,
      );
    } else if (size > CLOUDINARY_MAX_BYTES) {
      // PDF та інші raw стиснути не можемо — адміністратори викладуть їх
      // на Google Drive вручну після запуску в прод.
      SKIPPED_FILES.push({
        path: key,
        sizeMb: toMb(size),
        reason: 'raw-файл понад ліміт 10 МБ безкоштовного плану Cloudinary',
      });
      log('WARN', `Пропущено (raw понад 10 МБ): ${key} — ${toMb(size)} МБ`);
      return;
    }
  }

  try {
    const folder = path
      .join(CLOUDINARY_ROOT_FOLDER, path.dirname(relativePath))
      .replace(/\\/g, '/');

    const secureUrl = await uploadWithRetry(uploadPath, {
      folder,
      use_filename: true,
      unique_filename: false,
      overwrite: true,
      resource_type: isRaw ? 'raw' : 'auto',
      timeout: 120_000,
    });

    if (secureUrl) {
      GLOBAL_FILE_MAP[key] = secureUrl;
    } else {
      SKIPPED_FILES.push({
        path: key,
        sizeMb: toMb(size),
        reason: 'Cloudinary не повернув secure_url',
      });
      log('ERROR', `Немає secure_url: ${key}`);
    }
  } catch (error: unknown) {
    SKIPPED_FILES.push({
      path: key,
      sizeMb: toMb(size),
      reason: errorMessage(error),
    });
    log('ERROR', `Не завантажено ${key}: ${errorMessage(error)}`);
  } finally {
    if (tempPath && fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
  }
};

const extractCloudinaryUrl = (html: string): string => {
  const match = html.match(
    /src=["'](https:\/\/res\.cloudinary\.com[^"']+)["']/,
  );
  return match ? match[1] : '';
};

// --- ЕТАП 0: Очищення Cloudinary (лише з --reset) ---
const cleanCloudinary = async (): Promise<void> => {
  log('WARN', 'RESET: повне очищення Cloudinary...');
  for (const resourceType of ['image', 'raw', 'video'] as const) {
    try {
      await cloudinary.api.delete_resources_by_prefix(
        `${CLOUDINARY_ROOT_FOLDER}/`,
        { resource_type: resourceType },
      );
    } catch (error: unknown) {
      log(
        'WARN',
        `Не вдалося очистити ${resourceType}: ${errorMessage(error)}`,
      );
    }
  }
};

// --- ЕТАП 1: Завантаження файлів ---
const uploadAllFiles = async (): Promise<void> => {
  log('INFO', 'ЕТАП 1: завантаження файлів у Cloudinary');

  if (!fs.existsSync(UPLOAD_DIR)) {
    throw new Error(`Папку не знайдено: ${UPLOAD_DIR}`);
  }

  const allFiles = getAllFiles(UPLOAD_DIR);
  const alreadyDone = RESET
    ? 0
    : allFiles.filter((file) => {
        const key = `/${path.relative(MIGRATION_DIR, file).replace(/\\/g, '/')}`;
        return Boolean(GLOBAL_FILE_MAP[key]);
      }).length;

  log(
    'INFO',
    `Файлів на диску: ${allFiles.length}, вже в хмарі: ${alreadyDone}`,
  );

  for (let i = 0; i < allFiles.length; i += UPLOAD_BATCH_SIZE) {
    const batch = allFiles.slice(i, i + UPLOAD_BATCH_SIZE);
    await Promise.allSettled(batch.map((file) => processFile(file)));

    // Пишемо карту після кожного батчу, щоб обрив не втратив прогрес
    fs.writeFileSync(OUTPUT_MAP_FILE, JSON.stringify(GLOBAL_FILE_MAP, null, 2));
    log(
      'INFO',
      `Оброблено ${Math.min(i + UPLOAD_BATCH_SIZE, allFiles.length)}/${allFiles.length}`,
    );
  }

  fs.writeFileSync(SKIPPED_FILE, JSON.stringify(SKIPPED_FILES, null, 2));
  log(
    'INFO',
    `ЕТАП 1 завершено. У карті ${Object.keys(GLOBAL_FILE_MAP).length} файлів, пропущено ${SKIPPED_FILES.length}`,
  );
};

// --- ЕТАП 2: Міграція бази даних ---
const migrateDatabase = async (): Promise<void> => {
  log('INFO', 'ЕТАП 2: імпорт постів у PostgreSQL');

  if (!fs.existsSync(POSTS_JSON_FILE)) {
    throw new Error(`JSON БД не знайдено: ${POSTS_JSON_FILE}`);
  }

  const rawData = fs.readFileSync(POSTS_JSON_FILE, 'utf-8');

  if (!rawData.includes(ENCODING_CANARY)) {
    throw new Error(
      `posts.json не читається як UTF-8: у тексті немає "${ENCODING_CANARY}". ` +
        'Перевірте кодування експорту перед імпортом.',
    );
  }

  const parsedData = JSON.parse(rawData) as PostItem[] | { data?: PostItem[] };

  let postsArray: PostItem[] = [];
  if (Array.isArray(parsedData)) {
    const tableItem = parsedData.find(
      (item) => item.type === 'table' && item.data,
    );
    postsArray = tableItem?.data ?? parsedData;
  } else {
    postsArray = parsedData.data ?? [];
  }

  if (RESET) {
    log('WARN', 'RESET: очищення таблиці Post');
    await prisma.post.deleteMany();
  }

  const replaceLinks = buildReplacer(GLOBAL_FILE_MAP);
  log('INFO', `Постів у джерелі: ${postsArray.length}`);

  let imported = 0;
  let skipped = 0;

  for (const item of postsArray) {
    const oldId = item.id === undefined ? null : Number(item.id);
    if (oldId === null || Number.isNaN(oldId)) {
      skipped += 1;
      log('WARN', `Пропущено запис без валідного id: ${item.capt ?? '—'}`);
      continue;
    }

    const processedShort = replaceLinks(item.short ?? '');
    const processedContent = replaceLinks(item.content ?? '');

    const content =
      processedContent || processedShort || '<p>Архівний вміст.</p>';

    const payload = {
      title: item.capt || item.title || 'Без назви',
      shortDescription: processedShort,
      content,
      imageUrl:
        extractCloudinaryUrl(processedShort) ||
        extractCloudinaryUrl(processedContent) ||
        '',
      category: item.menu || 'other',
      lang: item.lang === 'en' ? 'en' : 'uk',
      viewsCount: item.views ? Number(item.views) : 0,
      author: 'Archive',
      tags: ['archive', item.menu || 'other'],
      originalData: item as unknown as Prisma.InputJsonValue,
    };

    try {
      await prisma.post.upsert({
        where: { oldId },
        create: {
          ...payload,
          oldId,
          createdAt: item.created_at ? new Date(item.created_at) : new Date(),
        },
        // createdAt не чіпаємо — дата публікації береться з архіву лише раз
        update: payload,
      });
      imported += 1;
    } catch (error: unknown) {
      skipped += 1;
      log('ERROR', `Пост oldId=${oldId}: ${errorMessage(error)}`);
    }
  }

  log(
    'INFO',
    `ЕТАП 2 завершено. Імпортовано ${imported}, пропущено ${skipped}`,
  );
};

// --- ГОЛОВНИЙ ЗАПУСК ---
const start = async (): Promise<void> => {
  let exitCode = 0;

  try {
    log('INFO', `=== Старт міграції${RESET ? ' (RESET)' : ''} ===`);
    await prisma.$connect();

    if (RESET) await cleanCloudinary();

    await uploadAllFiles();
    await migrateDatabase();

    log('INFO', '=== Міграцію завершено ===');
    // Копіювати карту на клієнт більше не треба: посилання підставляються
    // тут, у контент постів, а клієнт отримує їх уже готовими з бази.
  } catch (error: unknown) {
    exitCode = 1;
    log('ERROR', `FATAL: ${errorMessage(error)}`);
  } finally {
    // З'єднання закриваємо завжди — інакше вони висять на Neon
    // і з'їдають ліміт безкоштовного плану.
    await prisma.$disconnect();
    await pool.end();
    logStream.end();
  }

  process.exit(exitCode);
};

void start();
