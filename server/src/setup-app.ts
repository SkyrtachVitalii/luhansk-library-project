import { INestApplication, ValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import {
  json,
  urlencoded,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import helmet from 'helmet';

const DEV_CORS_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];

export function resolveCorsOrigin(): string[] | boolean {
  const configured = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (configured && configured.length > 0) {
    return configured;
  }

  const isProduction =
    process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);

  return isProduction ? false : DEV_CORS_ORIGINS;
}

/**
 * Спільні middleware для локального `main.ts` і serverless `api/index.ts`.
 * Без cookie-parser Express не наповнює `request.cookies`, і AuthGuard не
 * бачить JWT, який Next надсилає заголовком `Cookie` з Server Components.
 */
export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix('api');

  const apiHelmet = helmet();
  // Swagger UI використовує inline-ініціалізацію та (на Vercel) CDN-асети,
  // тому послаблюємо CSP/COEP лише для маршрутів документації.
  const docsHelmet = helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });

  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/docs')) {
      docsHelmet(req, res, next);
      return;
    }
    apiHelmet(req, res, next);
  });

  app.enableCors({
    origin: resolveCorsOrigin(),
    credentials: true,
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );
  app.use(json({ limit: '2mb' }));
  app.use(urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
}
