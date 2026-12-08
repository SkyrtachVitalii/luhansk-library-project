import { INestApplication, ValidationPipe } from '@nestjs/common';
import { resolveCorsOrigin, setupApp } from './setup-app';

describe('setupApp', () => {
  const originalCorsOrigins = process.env.CORS_ORIGINS;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;

  afterEach(() => {
    if (originalCorsOrigins === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = originalCorsOrigins;

    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;

    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  });

  it('configures api global prefix, helmet, CORS, ValidationPipe, and cookie-parser', () => {
    const setGlobalPrefix = jest.fn();
    const enableCors = jest.fn();
    const useGlobalPipes = jest.fn();
    const use = jest.fn();

    const app = {
      setGlobalPrefix,
      enableCors,
      useGlobalPipes,
      use,
    } as unknown as INestApplication;

    setupApp(app);

    expect(setGlobalPrefix).toHaveBeenCalledWith('api');
    expect(enableCors).toHaveBeenCalledWith({
      origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
      credentials: true,
    });
    expect(useGlobalPipes).toHaveBeenCalledWith(expect.any(ValidationPipe));
    expect(use).toHaveBeenCalledTimes(2);
    expect(use).toHaveBeenNthCalledWith(1, expect.any(Function));
    expect(use).toHaveBeenNthCalledWith(2, expect.any(Function));
  });

  it('parses CORS_ORIGINS env var when provided', () => {
    process.env.CORS_ORIGINS =
      'https://client.vercel.app, https://library.lg.ua';
    expect(resolveCorsOrigin()).toEqual([
      'https://client.vercel.app',
      'https://library.lg.ua',
    ]);
  });

  it('disables cross-origin in production when CORS_ORIGINS is omitted', () => {
    delete process.env.CORS_ORIGINS;
    process.env.NODE_ENV = 'production';
    expect(resolveCorsOrigin()).toBe(false);
  });
});
