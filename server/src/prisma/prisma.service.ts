import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

/**
 * Neon має ліміт з'єднань на безкоштовному плані, а кожен інстанс
 * serverless-функції піднімає власний пул. Тому в проді пул обмежений
 * одним з'єднанням і йде через PgBouncer-ендпоінт (`-pooler` у хості).
 */
const isServerless = Boolean(process.env.VERCEL);

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private readonly pool: Pool;

  constructor() {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        'DATABASE_URL не визначено. Додайте pooled-рядок підключення Neon у .env',
      );
    }

    const pool = new Pool({
      connectionString,
      max: isServerless ? 1 : 5,
      idleTimeoutMillis: 10_000,
      // Neon присипляє compute після простою — перше з'єднання чекає на пробудження
      connectionTimeoutMillis: 15_000,
      allowExitOnIdle: isServerless,
    });

    super({ adapter: new PrismaPg(pool) });
    this.pool = pool;

    // PgBouncer розриває простоюючі з'єднання; без слухача pg кидає
    // незловлену помилку, яка завершує процес
    this.pool.on('error', (error: Error) => {
      this.logger.error(`Помилка простоюючого з'єднання: ${error.message}`);
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    await this.pool.end();
  }
}
