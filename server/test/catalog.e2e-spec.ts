import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { Role } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createMockPrismaService } from '../src/prisma/prisma.mock';
import { UnilibClientService } from '../src/catalog/unilib-client.service';
import { setupApp } from '../src/setup-app';

describe('CatalogController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let mockUnilibClient: {
    isConfigured: jest.Mock;
    getConfig: jest.Mock;
    query: jest.Mock;
    queryOne: jest.Mock;
    executeTransaction: jest.Mock;
    ping: jest.Mock;
  };

  const sign = (role: Role, userId = 1) =>
    jwtService.signAsync({ userId, role });

  beforeEach(async () => {
    const mockPrisma = createMockPrismaService();
    mockUnilibClient = {
      isConfigured: jest.fn().mockReturnValue(false),
      getConfig: jest.fn().mockReturnValue(null),
      query: jest.fn().mockResolvedValue([]),
      queryOne: jest.fn().mockResolvedValue(null),
      executeTransaction: jest.fn(),
      ping: jest.fn().mockResolvedValue({
        ok: false,
        latencyMs: 0,
        error: 'Not configured',
      }),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .overrideProvider(UnilibClientService)
      .useValue(mockUnilibClient)
      .compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    jwtService = app.get(JwtService);
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('GET /api/catalog/config returns fallback fields when UniLib is unconfigured', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/catalog/config')
      .expect(200);

    const body = res.body as {
      connected: boolean;
      fields: Array<{ label: string }>;
      storageLocations: Array<{ value: string; label: string }>;
    };
    expect(body.connected).toBe(false);
    expect(body.fields).toHaveLength(11);
    expect(body.fields.some((f) => f.label === 'Місце роботи автора')).toBe(
      true,
    );
    expect(body.storageLocations[0].value).toBe('');
  });

  it('POST /api/catalog/search validates empty criteria (400) and invalid sortBy (400)', async () => {
    await request(app.getHttpServer())
      .post('/api/catalog/search')
      .send({ resourceType: 'all', onlyElectronic: false, fields: {} })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/catalog/search')
      .send({ sortBy: 'invalid_col', fields: { '203': 'test' } })
      .expect(400);
  });

  it('POST /api/catalog/search executes parameterized search with mocked Firebird', async () => {
    mockUnilibClient.isConfigured.mockReturnValue(true);
    mockUnilibClient.getConfig.mockReturnValue({
      host: 'localhost',
      port: 3050,
      database: 'unilib',
      user: 'SYSDBA',
      password: '',
      charset: 'UTF8',
      booksDir: null,
      writeStats: false,
      timeoutMs: 8000,
    });

    mockUnilibClient.query.mockImplementation((sql: string) => {
      if (sql.includes('FROM OPTIONS')) {
        return Promise.resolve([
          { recno: 203, title: 'Назва', memo: '[200a] "<data>"' },
        ]);
      }
      if (sql.includes('FROM UNF_1')) {
        return Promise.resolve([
          {
            rm_index: '200',
            rm_field: null,
            table_name: 'DESCRIP_2',
            field_name: 'REF_HEADINGS_18',
            field_type: 'HEADINGS_18',
            field_num: null,
            bg: null,
            ed: null,
            rep: null,
          },
          {
            rm_index: '200',
            rm_field: 'a',
            table_name: 'HEADINGS_18',
            field_name: 'START_DATA',
            field_type: 'STR255',
            field_num: 1,
            bg: null,
            ed: null,
            rep: null,
          },
          {
            rm_index: '856',
            rm_field: 'f',
            table_name: 'ELECTR_RES_27',
            field_name: 'DATA',
            field_type: 'STR255',
            field_num: 6,
            bg: null,
            ed: null,
            rep: null,
          },
        ]);
      }
      if (sql.includes('FROM DESCRIP_2')) {
        return Promise.resolve([
          {
            recno_2: 101,
            rootid: 1,
            status: 'eam0',
            press_marks: '84/К-12',
            author: 'Костенко Л.',
            heading: 'Берестечко',
            rest_info: null,
            public_year: '1999',
            volumes: '180 с.',
            img: null,
          },
        ]);
      }
      return Promise.resolve([]);
    });

    mockUnilibClient.queryOne.mockResolvedValue({ total: 1 });

    const res = await request(app.getHttpServer())
      .post('/api/catalog/search')
      .send({ fields: { '203': 'Берестечко' }, page: 1, limit: 30 })
      .expect(200);

    const body = res.body as {
      items: Array<{ recno2: number; heading: string }>;
      meta: { total: number };
    };
    expect(body.meta.total).toBe(1);
    expect(body.items[0].heading).toBe('Берестечко');
  });

  it('GET /api/catalog/files/:recno rejects unauthenticated guests with 401', async () => {
    await request(app.getHttpServer()).get('/api/catalog/files/77').expect(401);
  });

  it('GET /api/catalog/status & POST /api/catalog/cache/clear enforce manager/admin RBAC', async () => {
    await request(app.getHttpServer()).get('/api/catalog/status').expect(401);

    const userToken = await sign(Role.user, 10);
    await request(app.getHttpServer())
      .get('/api/catalog/status')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/catalog/cache/clear')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    const managerToken = await sign(Role.manager, 2);
    await request(app.getHttpServer())
      .get('/api/catalog/status')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);

    const adminToken = await sign(Role.admin, 1);
    await request(app.getHttpServer())
      .post('/api/catalog/cache/clear')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
  });
});
