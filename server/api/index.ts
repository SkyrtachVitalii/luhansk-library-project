import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { setupApp } from '../src/setup-app';
import { setupSwagger } from '../src/swagger';
import { ExpressAdapter } from '@nestjs/platform-express';
import express, { Request, Response } from 'express';

// Кешуємо саме проміс, а не готовий застосунок: інакше кілька запитів,
// що прилетіли в холодний інстанс одночасно, створять по власному
// Nest-застосунку — а отже по власному пулу з'єднань до Neon.
let serverPromise: Promise<express.Express> | undefined;

async function createServer(): Promise<express.Express> {
  const expressApp = express();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressApp),
  );

  setupApp(app);
  setupSwagger(app);

  // Ініціалізуємо додаток (але не викликаємо listen, бо Vercel керує портом)
  await app.init();

  return expressApp;
}

export default async function handler(req: Request, res: Response) {
  // Скидаємо проміс при збої ініціалізації, щоб наступні запити на теплому
  // інстансі не отримували назавжди закешований rejected Promise.
  serverPromise ??= createServer().catch((error: unknown) => {
    serverPromise = undefined;
    throw error;
  });
  const server = await serverPromise;
  server(req, res);
}
