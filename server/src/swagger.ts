import { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  OpenAPIObject,
  SwaggerCustomOptions,
  SwaggerModule,
} from '@nestjs/swagger';

export const SWAGGER_PATH = 'docs';
export const SWAGGER_UI_ROUTE = '/api/docs';
export const SWAGGER_JSON_ROUTE = '/api/docs-json';
const SWAGGER_UI_CDN_BASE =
  'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.34.1';

export function isSwaggerEnabled(): boolean {
  return process.env.SWAGGER_ENABLED !== 'false';
}

export function buildSwaggerConfig(): Omit<OpenAPIObject, 'paths'> {
  return new DocumentBuilder()
    .setTitle('Luhansk Library API')
    .setDescription(
      'REST API вебпорталу Луганської обласної універсальної наукової бібліотеки (v1.0). ' +
        'Автентифікація підтримує Bearer JWT або httpOnly cookie `token`.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'JWT токен, отриманий через POST /api/auth/login',
      },
      'bearer',
    )
    .addCookieAuth(
      'token',
      {
        type: 'apiKey',
        in: 'cookie',
        name: 'token',
        description:
          'HttpOnly cookie `token`, встановлена при POST /api/auth/login',
      },
      'cookie',
    )
    .build();
}

export function createSwaggerDocument(app: INestApplication): OpenAPIObject {
  return SwaggerModule.createDocument(app, buildSwaggerConfig());
}

export function setupSwagger(app: INestApplication): void {
  if (!isSwaggerEnabled()) {
    return;
  }

  const isVercel = Boolean(process.env.VERCEL);
  const customOptions: SwaggerCustomOptions = {
    useGlobalPrefix: true,
    customSiteTitle: 'Luhansk Library API — Swagger',
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
    },
    ...(isVercel
      ? {
          customCssUrl: `${SWAGGER_UI_CDN_BASE}/swagger-ui.css`,
          customJs: [
            `${SWAGGER_UI_CDN_BASE}/swagger-ui-bundle.js`,
            `${SWAGGER_UI_CDN_BASE}/swagger-ui-standalone-preset.js`,
          ],
        }
      : {}),
  };

  SwaggerModule.setup(
    SWAGGER_PATH,
    app,
    () => createSwaggerDocument(app),
    customOptions,
  );
}
