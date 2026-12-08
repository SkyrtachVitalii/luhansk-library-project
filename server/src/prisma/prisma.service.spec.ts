import { Logger } from '@nestjs/common';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaService } from './prisma.service';

const connectMock = jest.fn<Promise<void>, []>();
const disconnectMock = jest.fn<Promise<void>, []>();
const poolOnMock = jest.fn();
const poolEndMock = jest.fn<Promise<void>, []>();

jest.mock('@prisma/client', () => ({
  PrismaClient: class MockPrismaClient {
    $connect = connectMock;
    $disconnect = disconnectMock;
    constructor(public readonly options?: unknown) {}
  },
}));

jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation(() => ({
    on: poolOnMock,
    end: poolEndMock,
  })),
}));

jest.mock('@prisma/adapter-pg', () => ({
  PrismaPg: jest.fn().mockImplementation((pool: unknown) => ({ pool })),
}));

describe('PrismaService', () => {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  const originalVercel = process.env.VERCEL;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.VERCEL;
    connectMock.mockResolvedValue(undefined);
    disconnectMock.mockResolvedValue(undefined);
    poolEndMock.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
    if (originalVercel === undefined) {
      delete process.env.VERCEL;
    } else {
      process.env.VERCEL = originalVercel;
    }
    jest.restoreAllMocks();
  });

  it('throws an error if DATABASE_URL is not defined', () => {
    delete process.env.DATABASE_URL;

    expect(() => new PrismaService()).toThrow(
      'DATABASE_URL не визначено. Додайте pooled-рядок підключення Neon у .env',
    );
  });

  it('initializes pg Pool, PrismaPg adapter, and handles idle pool errors', () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/testdb';
    const loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const service = new PrismaService();

    expect(service).toBeDefined();
    expect(Pool).toHaveBeenCalledWith({
      connectionString: 'postgresql://user:pass@localhost:5432/testdb',
      max: 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
      allowExitOnIdle: false,
    });
    expect(PrismaPg).toHaveBeenCalledTimes(1);
    expect(poolOnMock).toHaveBeenCalledWith('error', expect.any(Function));

    const [, errorHandler] = poolOnMock.mock.calls[0] as [
      string,
      (error: Error) => void,
    ];
    errorHandler(new Error('connection reset'));
    expect(loggerErrorSpy).toHaveBeenCalledWith(
      "Помилка простоюючого з'єднання: connection reset",
    );
  });

  it('connects on module init and disconnects + ends pool on module destroy', async () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/testdb';
    const service = new PrismaService();

    await service.onModuleInit();
    expect(connectMock).toHaveBeenCalledTimes(1);

    await service.onModuleDestroy();
    expect(disconnectMock).toHaveBeenCalledTimes(1);
    expect(poolEndMock).toHaveBeenCalledTimes(1);
  });

  it('uses serverless pool limits and skips eager $connect when VERCEL is set', async () => {
    process.env.VERCEL = '1';
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/testdb';
    const service = new PrismaService();

    expect(Pool).toHaveBeenCalledWith({
      connectionString: 'postgresql://user:pass@localhost:5432/testdb',
      max: 1,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 15_000,
      allowExitOnIdle: true,
    });

    await service.onModuleInit();
    expect(connectMock).not.toHaveBeenCalled();
  });

  it('still ends the pg pool when $disconnect rejects on module destroy', async () => {
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/testdb';
    disconnectMock.mockRejectedValueOnce(new Error('disconnect failed'));
    const service = new PrismaService();

    await expect(service.onModuleDestroy()).rejects.toThrow(
      'disconnect failed',
    );
    expect(poolEndMock).toHaveBeenCalledTimes(1);
  });
});
