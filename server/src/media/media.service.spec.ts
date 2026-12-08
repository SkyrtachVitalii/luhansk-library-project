/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { MediaAsset, MediaResourceType, PostStatus } from '@prisma/client';
import type { UploadApiResponse } from 'cloudinary';
import { MediaService } from './media.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../prisma/prisma.mock';
import {
  CloudinaryAdminResource,
  UploadService,
} from '../upload/upload.service';

const makeAsset = (overrides: Partial<MediaAsset> = {}): MediaAsset => ({
  id: 1,
  publicId: 'luhansk_library_images/cover',
  url: 'https://res.cloudinary.com/demo/image/upload/cover.jpg',
  resourceType: MediaResourceType.image,
  mimeType: 'image/jpeg',
  originalName: 'cover.jpg',
  folder: 'luhansk_library_images',
  bytes: 12000,
  width: 1200,
  height: 458,
  alt: null,
  uploadedById: 1,
  createdAt: new Date('2026-12-08T10:00:00.000Z'),
  ...overrides,
});

describe('MediaService', () => {
  let service: MediaService;
  let prisma: MockPrismaService;
  let uploadFileMock: jest.Mock<
    Promise<UploadApiResponse>,
    [Express.Multer.File, string?]
  >;
  let deleteFileMock: jest.Mock<Promise<void>, [string, 'image' | 'raw']>;
  let listResourcesMock: jest.Mock<
    Promise<{ resources: CloudinaryAdminResource[]; next_cursor?: string }>,
    [
      'image' | 'raw',
      { prefix?: string; nextCursor?: string; maxResults?: number }?,
    ]
  >;

  beforeEach(async () => {
    prisma = createMockPrismaService();
    uploadFileMock = jest.fn<
      Promise<UploadApiResponse>,
      [Express.Multer.File, string?]
    >();
    deleteFileMock = jest.fn<Promise<void>, [string, 'image' | 'raw']>();
    listResourcesMock = jest.fn<
      Promise<{ resources: CloudinaryAdminResource[]; next_cursor?: string }>,
      [
        'image' | 'raw',
        { prefix?: string; nextCursor?: string; maxResults?: number }?,
      ]
    >();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MediaService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: UploadService,
          useValue: {
            uploadFile: uploadFileMock,
            deleteFile: deleteFileMock,
            listResources: listResourcesMock,
          },
        },
      ],
    }).compile();

    service = module.get<MediaService>(MediaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('findAll filters by type, folder, search and returns distinct folders', async () => {
    const assets = [makeAsset()];
    prisma.mediaAsset.count.mockResolvedValue(1);
    prisma.mediaAsset.findMany
      .mockResolvedValueOnce(assets)
      .mockResolvedValueOnce([
        { folder: 'luhansk_library_images' },
        { folder: 'news' },
      ] as never);

    const res = await service.findAll({
      page: 1,
      limit: 20,
      type: 'image',
      folder: 'news',
      search: 'cover',
    });

    expect(res.data).toEqual(assets);
    expect(res.folders).toEqual(['luhansk_library_images', 'news']);
    expect(prisma.mediaAsset.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        resourceType: MediaResourceType.image,
        folder: 'news',
        OR: expect.any(Array) as unknown[],
      }) as Record<string, unknown>,
    });
  });

  it('upload validates folder name, uploads to Cloudinary, and upserts MediaAsset', async () => {
    const file = {
      buffer: Buffer.from('bytes'),
      originalname: 'banner.png',
      mimetype: 'image/png',
      size: 512,
    } as Express.Multer.File;

    await expect(service.upload(file, { folder: '../evil' })).rejects.toThrow(
      BadRequestException,
    );

    uploadFileMock.mockResolvedValue({
      public_id: 'news/banner',
      secure_url:
        'https://res.cloudinary.com/demo/image/upload/news/banner.png',
      bytes: 512,
      width: 800,
      height: 400,
    } as UploadApiResponse);
    const saved = makeAsset({ id: 2, folder: 'news', publicId: 'news/banner' });
    prisma.mediaAsset.upsert.mockResolvedValue(saved);

    const res = await service.upload(file, {
      folder: 'news',
      alt: 'Банер',
      userId: 3,
    });

    expect(res).toEqual(saved);
    expect(uploadFileMock).toHaveBeenCalledWith(file, 'news');
    expect(prisma.mediaAsset.upsert).toHaveBeenCalled();
  });

  it('remove throws ConflictException with usedInPosts unless force=true', async () => {
    const asset = makeAsset();
    prisma.mediaAsset.findUnique.mockResolvedValue(asset);
    prisma.post.findMany
      .mockResolvedValueOnce([
        {
          id: 10,
          title: 'Пост із фото',
          slug: 'post-iz-foto',
          oldId: null,
          status: PostStatus.published,
        },
      ] as never)
      .mockResolvedValueOnce([] as never);

    await expect(service.remove(1, false)).rejects.toThrow(ConflictException);
    expect(deleteFileMock).not.toHaveBeenCalled();

    deleteFileMock.mockResolvedValue();
    prisma.mediaAsset.delete.mockResolvedValue(asset);

    const forced = await service.remove(1, true);
    expect(forced).toEqual({
      message: 'Файл успішно видалено',
      deletedId: 1,
      publicId: asset.publicId,
    });
    expect(deleteFileMock).toHaveBeenCalledWith(
      asset.publicId,
      MediaResourceType.image,
    );
  });

  it('remove throws NotFoundException when asset does not exist', async () => {
    prisma.mediaAsset.findUnique.mockResolvedValue(null);
    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
  });

  it('syncFromCloudinary paginates image and raw resources and batches DB writes', async () => {
    listResourcesMock
      .mockResolvedValueOnce({
        resources: [
          {
            public_id: 'library_archive_main/a',
            secure_url: 'https://res.cloudinary.com/demo/image/upload/a.jpg',
            resource_type: 'image',
            format: 'jpg',
            bytes: 1000,
          },
        ],
        next_cursor: undefined,
      })
      .mockResolvedValueOnce({
        resources: [
          {
            public_id: 'documents/report.pdf',
            secure_url: 'https://res.cloudinary.com/demo/raw/upload/report.pdf',
            resource_type: 'raw',
            bytes: 2048,
          },
        ],
        next_cursor: undefined,
      });

    prisma.mediaAsset.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ publicId: 'documents/report.pdf' }] as never);
    prisma.mediaAsset.createMany.mockResolvedValue({ count: 1 });
    prisma.mediaAsset.update.mockResolvedValue(makeAsset());

    const res = await service.syncFromCloudinary();

    expect(res).toEqual({
      message: 'Синхронізацію з Cloudinary завершено',
      scanned: 2,
      created: 1,
      updated: 1,
    });
    expect(listResourcesMock).toHaveBeenCalledWith('image', {
      prefix: undefined,
      nextCursor: undefined,
      maxResults: 500,
    });
    expect(prisma.mediaAsset.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.mediaAsset.update).toHaveBeenCalledTimes(1);
  });
});
