import { INestApplication } from '@nestjs/common';
import cookieParser from 'cookie-parser';

/**
 * Спільні middleware для локального `main.ts` і serverless `api/index.ts`.
 * Без cookie-parser Express не наповнює `request.cookies`, і AuthGuard не
 * бачить JWT, який Next надсилає заголовком `Cookie` з Server Components.
 */
export function setupApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
  app.enableCors();
  app.use(cookieParser());
}
