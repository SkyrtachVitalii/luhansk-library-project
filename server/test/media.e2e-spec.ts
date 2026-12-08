import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { MediaAsset, MediaResourceType, PostStatus } from '@prisma/client';
import {
  v2 as cloudinary,
  UploadApiOptions,
  UploadApiResponse,
  UploadResponseCallback,
} from 'cloudinary';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../src/prisma/prisma.mock';
import { setupApp } from '../src/setup-app';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
    api: {
      resources: jest.fn(),
    },
  },
}));

const makeAsset = (overrides: Partial<MediaAsset> = {}): MediaAsset => ({
  id: 1,
  publicId: 'luhansk_library_images/cover',
  url: 'https://res.cloudinary.com/demo/image/upload/cover.jpg',
  resourceType: MediaResourceType.image,
  mimeType: 'image/jpeg',
  originalName: 'cover.jpg',
  folder: 'luhansk_library_images',
  bytes: 1024,
  width: 1200,
  height: 458,
  alt: null,
  uploadedById: 1,
  createdAt: new Date('2026-12-08T10:00:00.000Z'),
  ...overrides,
});

describe('MediaController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let mockPrisma: MockPrismaService;
  let loggerErrorSpy: jest.SpyInstance;

  const sign = (role: 'user' | 'manager' | 'admin') =>
    jwtService.signAsync({ userId: 1, role });

  beforeEach(async () => {
    mockPrisma = createMockPrismaService();
    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    jwtService = app.get(JwtService);
  });

  afterEach(async () => {
    loggerErrorSpy.mockRestore();
    await app.close();
    jest.clearAllMocks();
  });

  it('rejects unauthenticated and regular user requests', async () => {
    await request(app.getHttpServer()).get('/api/media').expect(401);

    const userToken = await sign('user');
    await request(app.getHttpServer())
      .get('/api/media')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });

  it('allows manager to list and upload media, but restricts /sync to admin', async () => {
    const managerToken = await sign('manager');

    mockPrisma.mediaAsset.count.mockResolvedValue(1);
    mockPrisma.mediaAsset.findMany
      .mockResolvedValueOnce([makeAsset()])
      .mockResolvedValueOnce([{ folder: 'luhansk_library_images' }] as never);

    const listRes = await request(app.getHttpServer())
      .get('/api/media?type=image')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
    expect((listRes.body as { totalItems: number }).totalItems).toBe(1);

    const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
    uploadStreamMock.mockImplementation(
      (_options: UploadApiOptions, callback: UploadResponseCallback) => {
        callback(undefined, {
          secure_url: 'https://res.cloudinary.com/demo/raw/upload/plan.docx',
          public_id: 'documents/plan.docx',
          bytes: 2048,
        } as UploadApiResponse);
        return { end: jest.fn() };
      },
    );

    const createdDoc = makeAsset({
      id: 2,
      publicId: 'documents/plan.docx',
      resourceType: MediaResourceType.raw,
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    mockPrisma.mediaAsset.upsert.mockResolvedValue(createdDoc);

    await request(app.getHttpServer())
      .post('/api/media/upload')
      .set('Authorization', `Bearer ${managerToken}`)
      .field('folder', 'documents')
      .attach('file', Buffer.from('docx-content'), {
        filename: 'plan.docx',
        contentType:
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/media/sync')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(403);

    const adminToken = await sign('admin');
    const resourcesMock = cloudinary.api.resources as jest.Mock;
    resourcesMock.mockResolvedValue({ resources: [], next_cursor: undefined });

    const syncRes = await request(app.getHttpServer())
      .post('/api/media/sync')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(201);
    expect((syncRes.body as { scanned: number }).scanned).toBe(0);
  });

  it('returns 409 Conflict when deleting media in use and allows ?force=true', async () => {
    const managerToken = await sign('manager');
    const asset = makeAsset();
    mockPrisma.mediaAsset.findUnique.mockResolvedValue(asset);
    mockPrisma.post.findMany
      .mockResolvedValueOnce([
        {
          id: 7,
          title: 'Новина',
          slug: 'novyna',
          oldId: null,
          status: PostStatus.published,
        },
      ] as never)
      .mockResolvedValueOnce([] as never);

    const conflictRes = await request(app.getHttpServer())
      .delete('/api/media/1')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(409);

    expect(
      (conflictRes.body as { usedInPosts: Array<{ id: number }> }).usedInPosts,
    ).toHaveLength(1);

    const destroyMock = cloudinary.uploader.destroy as jest.Mock;
    destroyMock.mockResolvedValue({ result: 'ok' });
    mockPrisma.mediaAsset.delete.mockResolvedValue(asset);

    await request(app.getHttpServer())
      .delete('/api/media/1?force=true')
      .set('Authorization', `Bearer ${managerToken}`)
      .expect(200);
  });
});
