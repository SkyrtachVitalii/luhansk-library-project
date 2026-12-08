import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import {
  v2 as cloudinary,
  UploadApiOptions,
  UploadApiResponse,
  UploadResponseCallback,
} from 'cloudinary';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { createMockPrismaService } from '../src/prisma/prisma.mock';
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

describe('UploadController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;

  const sign = (role: 'user' | 'manager' | 'admin') =>
    jwtService.signAsync({ userId: 1, role });

  beforeEach(async () => {
    const mockPrisma = createMockPrismaService();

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
    await app.close();
    jest.clearAllMocks();
  });

  it('POST /api/upload rejects unauthenticated requests with 401', () => {
    return request(app.getHttpServer()).post('/api/upload').expect(401);
  });

  it('POST /api/upload rejects regular reader role with 403', async () => {
    const token = await sign('user');

    return request(app.getHttpServer())
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('POST /api/upload returns 400 when no file is attached', async () => {
    const token = await sign('admin');

    return request(app.getHttpServer())
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .expect(400)
      .expect((res) => {
        expect((res.body as { message: string }).message).toBe(
          'Немає файлу для завантаження',
        );
      });
  });

  it('POST /api/upload rejects disallowed MIME types with 400', async () => {
    const token = await sign('manager');

    return request(app.getHttpServer())
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('MZ-executable'), {
        filename: 'payload.exe',
        contentType: 'application/x-msdownload',
      })
      .expect(400);
  });

  it('POST /api/upload rejects files exceeding 4 MB limit with 413', async () => {
    const token = await sign('admin');
    const oversizedBuffer = Buffer.alloc(4 * 1024 * 1024 + 1024, 0x20);

    return request(app.getHttpServer())
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', oversizedBuffer, {
        filename: 'large.pdf',
        contentType: 'application/pdf',
      })
      .expect(413);
  });

  it('POST /api/upload uploads images with resource_type=auto and returns URL', async () => {
    const token = await sign('manager');
    const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
    uploadStreamMock.mockImplementation(
      (_options: UploadApiOptions, callback: UploadResponseCallback) => {
        callback(undefined, {
          secure_url: 'https://res.cloudinary.com/demo/image/upload/cover.png',
          public_id: 'luhansk_library_images/cover',
        } as UploadApiResponse);
        return { end: jest.fn() };
      },
    );

    const res = await request(app.getHttpServer())
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('fake-png-bytes'), {
        filename: 'cover.png',
        contentType: 'image/png',
      })
      .expect(201);

    expect(res.body).toEqual({
      message: 'Файл успішно завантажено',
      url: 'https://res.cloudinary.com/demo/image/upload/cover.png',
      public_id: 'luhansk_library_images/cover',
    });
    expect(uploadStreamMock).toHaveBeenCalledWith(
      { folder: 'luhansk_library_images', resource_type: 'auto' },
      expect.any(Function),
    );
  });

  it('POST /api/upload uploads PDFs with resource_type=raw for free Cloudinary plans', async () => {
    const token = await sign('admin');
    const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
    uploadStreamMock.mockImplementation(
      (_options: UploadApiOptions, callback: UploadResponseCallback) => {
        callback(undefined, {
          secure_url: 'https://res.cloudinary.com/demo/raw/upload/report.pdf',
          public_id: 'luhansk_library_images/report.pdf',
        } as UploadApiResponse);
        return { end: jest.fn() };
      },
    );

    const res = await request(app.getHttpServer())
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('%PDF-1.7'), {
        filename: 'report.pdf',
        contentType: 'application/pdf',
      })
      .expect(201);

    expect(res.body).toEqual({
      message: 'Файл успішно завантажено',
      url: 'https://res.cloudinary.com/demo/raw/upload/report.pdf',
      public_id: 'luhansk_library_images/report.pdf',
    });
    expect(uploadStreamMock).toHaveBeenCalledWith(
      { folder: 'luhansk_library_images', resource_type: 'raw' },
      expect.any(Function),
    );
  });
});
