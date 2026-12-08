import 'dotenv/config';
import { PrismaClient, Role, Gender } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcryptjs';

const RESET_PASSWORD = process.argv.includes('--reset-password');

const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const main = async (): Promise<void> => {
  const connectionString = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      'Не задано ані DIRECT_URL, ані DATABASE_URL. Задайте DIRECT_URL (пряме підключення Neon без -pooler).',
    );
  }

  const rawEmail = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const firstName = process.env.ADMIN_FIRST_NAME?.trim() || 'Admin';
  const lastName = process.env.ADMIN_LAST_NAME?.trim() || 'LOUNB';
  const phone = process.env.ADMIN_PHONE?.trim() || '';
  const address = process.env.ADMIN_ADDRESS?.trim() || '';

  if (!rawEmail?.trim()) {
    throw new Error('Не задано ADMIN_EMAIL.');
  }

  if (!password || password.trim().length < 6) {
    throw new Error(
      'Не задано ADMIN_PASSWORD або пароль коротший за 6 символів.',
    );
  }

  const email = normalizeEmail(rawEmail);

  const pool = new Pool({
    connectionString,
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
  });

  const prisma = new PrismaClient({
    adapter: new PrismaPg(pool),
    log: ['warn', 'error'],
  });

  try {
    await prisma.$connect();

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true },
    });

    if (existing) {
      const updateData: { role: Role; passwordHash?: string } = {
        role: Role.admin,
      };

      if (RESET_PASSWORD) {
        const salt = await bcrypt.genSalt(10);
        updateData.passwordHash = await bcrypt.hash(password, salt);
      }

      const updated = await prisma.user.update({
        where: { id: existing.id },
        omit: { passwordHash: true },
        data: updateData,
      });

      console.log(
        `[seed-admin] Оновлено адміністратора id=${updated.id} (${updated.email}), role=${updated.role}` +
          (RESET_PASSWORD ? ' (пароль скинуто).' : ' (пароль не змінювався).'),
      );
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const created = await prisma.user.create({
      omit: { passwordHash: true },
      data: {
        firstName,
        lastName,
        email,
        passwordHash,
        phone,
        address,
        gender: Gender.Male,
        dateOfBirth: new Date('1990-01-01T00:00:00.000Z'),
        gdprConsent: true,
        role: Role.admin,
      },
    });

    console.log(
      `[seed-admin] Створено першого адміністратора id=${created.id} (${created.email}), role=${created.role}.`,
    );
  } finally {
    try {
      await prisma.$disconnect();
    } finally {
      await pool.end();
    }
  }
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[seed-admin] Помилка: ${message}`);
  process.exit(1);
});
