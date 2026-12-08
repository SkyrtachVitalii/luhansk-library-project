import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { MediaAsset, MediaResourceType, Role } from '@prisma/client';
import { MediaController } from './media.controller';
import {
  FindAllMediaOptions,
  MediaService,
  MediaUsagePost,
} from './media.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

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

describe('MediaController', () => {
  let controller: MediaController;
  let findAllMock: jest.Mock<
    Promise<{
      data: MediaAsset[];
      currentPage: number;
      numberOfPages: number;
      totalItems: number;
      folders: string[];
    }>,
    [FindAllMediaOptions]
  >;
  let uploadMock: jest.Mock<
    Promise<MediaAsset>,
    [Express.Multer.File, { folder?: string; alt?: string; userId?: number }]
  >;
  let findUsageMock: jest.Mock<
    Promise<{ assetId: number; url: string; usedInPosts: MediaUsagePost[] }>,
    [number]
  >;
  let removeMock: jest.Mock<
    Promise<{ message: string; deletedId: number; publicId: string }>,
    [number, boolean]
  >;
  let syncMock: jest.Mock<
    Promise<{
      message: string;
      scanned: number;
      created: number;
      updated: number;
    }>,
    [string | undefined]
  >;
  let loggerErrorSpy: jest.SpyInstance;

  beforeEach(async () => {
    findAllMock = jest.fn<
      Promise<{
        data: MediaAsset[];
        currentPage: number;
        numberOfPages: number;
        totalItems: number;
        folders: string[];
      }>,
      [FindAllMediaOptions]
    >();
    uploadMock = jest.fn<
      Promise<MediaAsset>,
      [Express.Multer.File, { folder?: string; alt?: string; userId?: number }]
    >();
    findUsageMock = jest.fn<
      Promise<{ assetId: number; url: string; usedInPosts: MediaUsagePost[] }>,
      [number]
    >();
    removeMock = jest.fn<
      Promise<{ message: string; deletedId: number; publicId: string }>,
      [number, boolean]
    >();
    syncMock = jest.fn<
      Promise<{
        message: string;
        scanned: number;
        created: number;
        updated: number;
      }>,
      [string | undefined]
    >();

    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [MediaController],
      providers: [
        {
          provide: MediaService,
          useValue: {
            findAll: findAllMock,
            upload: uploadMock,
            findUsage: findUsageMock,
            remove: removeMock,
            syncFromCloudinary: syncMock,
          },
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<MediaController>(MediaController);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
    jest.clearAllMocks();
  });

  it('getMedia forwards parsed filters to service', async () => {
    const response = {
      data: [makeAsset()],
      currentPage: 1,
      numberOfPages: 1,
      totalItems: 1,
      folders: ['news'],
    };
    findAllMock.mockResolvedValue(response);

    const res = await controller.getMedia('1', '24', 'image', 'news', 'cover');

    expect(res).toEqual(response);
    expect(findAllMock).toHaveBeenCalledWith({
      page: 1,
      limit: 24,
      type: 'image',
      folder: 'news',
      search: 'cover',
    });
  });

  it('uploadMedia passes userId, folder, and alt to service', async () => {
    const file = { originalname: 'test.png' } as Express.Multer.File;
    const asset = makeAsset();
    uploadMock.mockResolvedValue(asset);

    const res = await controller.uploadMedia(file, 'news', 'Alt', {
      userId: 7,
      role: Role.manager,
    });

    expect(res).toEqual(asset);
    expect(uploadMock).toHaveBeenCalledWith(file, {
      folder: 'news',
      alt: 'Alt',
      userId: 7,
    });
  });

  it('rethrows HttpException such as ConflictException and NotFoundException', async () => {
    removeMock.mockRejectedValueOnce(new ConflictException('In use'));
    await expect(controller.deleteMedia(1, 'false')).rejects.toThrow(
      ConflictException,
    );

    findUsageMock.mockRejectedValueOnce(new NotFoundException('Missing'));
    await expect(controller.getMediaUsage(99)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('syncCloudinary delegates to service', async () => {
    const syncRes = {
      message: 'Синхронізацію з Cloudinary завершено',
      scanned: 5,
      created: 5,
      updated: 0,
    };
    syncMock.mockResolvedValue(syncRes);

    expect(await controller.syncCloudinary('news')).toEqual(syncRes);
    expect(syncMock).toHaveBeenCalledWith('news');
  });
});
