import { INestApplication } from '@nestjs/common';
import { SwaggerModule } from '@nestjs/swagger';
import {
  buildSwaggerConfig,
  isSwaggerEnabled,
  setupSwagger,
  SWAGGER_PATH,
} from './swagger';

describe('swagger', () => {
  const originalSwaggerEnabled = process.env.SWAGGER_ENABLED;
  const originalVercel = process.env.VERCEL;

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalSwaggerEnabled === undefined)
      delete process.env.SWAGGER_ENABLED;
    else process.env.SWAGGER_ENABLED = originalSwaggerEnabled;

    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;
  });

  it('enables Swagger by default and disables it only when SWAGGER_ENABLED=false', () => {
    delete process.env.SWAGGER_ENABLED;
    expect(isSwaggerEnabled()).toBe(true);

    process.env.SWAGGER_ENABLED = 'true';
    expect(isSwaggerEnabled()).toBe(true);

    process.env.SWAGGER_ENABLED = 'false';
    expect(isSwaggerEnabled()).toBe(false);
  });

  it('builds OpenAPI config with bearer and cookie auth schemes', () => {
    const config = buildSwaggerConfig();

    expect(config.info.title).toBe('Luhansk Library API');
    expect(config.info.version).toBe('1.0');
    expect(config.components?.securitySchemes).toHaveProperty('bearer');
    expect(config.components?.securitySchemes).toHaveProperty('cookie');
  });

  it('skips SwaggerModule.setup when SWAGGER_ENABLED=false', () => {
    process.env.SWAGGER_ENABLED = 'false';
    const setupSpy = jest
      .spyOn(SwaggerModule, 'setup')
      .mockImplementation(() => undefined);

    const app = {} as INestApplication;
    setupSwagger(app);

    expect(setupSpy).not.toHaveBeenCalled();
  });

  it('mounts Swagger locally with global prefix and without CDN URLs', () => {
    delete process.env.SWAGGER_ENABLED;
    delete process.env.VERCEL;
    const setupSpy = jest
      .spyOn(SwaggerModule, 'setup')
      .mockImplementation(() => undefined);

    const app = {} as INestApplication;
    setupSwagger(app);

    expect(setupSpy).toHaveBeenCalledWith(
      SWAGGER_PATH,
      app,
      expect.any(Function),
      expect.objectContaining({
        useGlobalPrefix: true,
      }),
    );

    const options = setupSpy.mock.calls[0]?.[3];
    expect(options?.customCssUrl).toBeUndefined();
    expect(options?.customJs).toBeUndefined();
  });

  it('uses jsDelivr CDN assets when running on Vercel serverless', () => {
    delete process.env.SWAGGER_ENABLED;
    process.env.VERCEL = '1';
    const setupSpy = jest
      .spyOn(SwaggerModule, 'setup')
      .mockImplementation(() => undefined);

    const app = {} as INestApplication;
    setupSwagger(app);

    expect(setupSpy).toHaveBeenCalledWith(
      SWAGGER_PATH,
      app,
      expect.any(Function),
      expect.objectContaining({
        useGlobalPrefix: true,
        customCssUrl: expect.stringContaining('swagger-ui.css') as string,
        customJs: expect.arrayContaining([
          expect.stringContaining('swagger-ui-bundle.js') as string,
          expect.stringContaining('swagger-ui-standalone-preset.js') as string,
        ]) as string[],
      }),
    );
  });
});
