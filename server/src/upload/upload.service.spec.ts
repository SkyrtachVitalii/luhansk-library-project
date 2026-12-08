import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import {
  v2 as cloudinary,
  UploadApiErrorResponse,
  UploadApiOptions,
  UploadApiResponse,
  UploadResponseCallback,
} from 'cloudinary';
import { UploadService } from './upload.service';

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
    },
  },
}));

describe('UploadService', () => {
  let service: UploadService;
  const originalNodeEnv = process.env.NODE_ENV;
  const originalVercel = process.env.VERCEL;
  const originalCloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const originalApiKey = process.env.CLOUDINARY_API_KEY;
  const originalApiSecret = process.env.CLOUDINARY_API_SECRET;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UploadService],
    }).compile();

    service = module.get<UploadService>(UploadService);
  });

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    if (originalVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = originalVercel;

    if (originalCloudName === undefined)
      delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = originalCloudName;

    if (originalApiKey === undefined) delete process.env.CLOUDINARY_API_KEY;
    else process.env.CLOUDINARY_API_KEY = originalApiKey;

    if (originalApiSecret === undefined)
      delete process.env.CLOUDINARY_API_SECRET;
    else process.env.CLOUDINARY_API_SECRET = originalApiSecret;

    jest.clearAllMocks();
  });

  describe('uploadFile', () => {
    it('should throw BadRequestException if no file provided', async () => {
      await expect(
        service.uploadFile(undefined as unknown as Express.Multer.File),
      ).rejects.toThrow(new BadRequestException('Файл не знайдено'));
    });

    it('should upload image buffer with resource_type=auto to default folder', async () => {
      const mockResult = {
        secure_url: 'https://res.cloudinary.com/demo/image.png',
        public_id: 'img_1',
      } as UploadApiResponse;
      const mockFile = {
        buffer: Buffer.from('test'),
        mimetype: 'image/png',
      } as Express.Multer.File;
      const endMock = jest.fn();

      const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
      uploadStreamMock.mockImplementation(
        (_options: UploadApiOptions, callback: UploadResponseCallback) => {
          callback(undefined, mockResult);
          return { end: endMock };
        },
      );

      const result = await service.uploadFile(mockFile);

      expect(result).toEqual(mockResult);
      expect(uploadStreamMock).toHaveBeenCalledWith(
        { folder: 'luhansk_library_images', resource_type: 'auto' },
        expect.any(Function),
      );
      expect(endMock).toHaveBeenCalledWith(mockFile.buffer);
    });

    it('should upload PDF buffer with resource_type=raw for Cloudinary free tier delivery', async () => {
      const mockResult = {
        secure_url: 'https://res.cloudinary.com/demo/raw/upload/doc.pdf',
        public_id: 'custom_folder/doc.pdf',
      } as UploadApiResponse;
      const mockFile = {
        buffer: Buffer.from('%PDF-1.7'),
        mimetype: 'application/pdf',
      } as Express.Multer.File;
      const endMock = jest.fn();

      const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
      uploadStreamMock.mockImplementation(
        (_options: UploadApiOptions, callback: UploadResponseCallback) => {
          callback(undefined, mockResult);
          return { end: endMock };
        },
      );

      const result = await service.uploadFile(mockFile, 'custom_folder');

      expect(result).toEqual(mockResult);
      expect(uploadStreamMock).toHaveBeenCalledWith(
        { folder: 'custom_folder', resource_type: 'raw' },
        expect.any(Function),
      );
    });

    it('should throw InternalServerErrorException in production if Cloudinary env vars are missing', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.CLOUDINARY_CLOUD_NAME;
      delete process.env.CLOUDINARY_API_KEY;
      delete process.env.CLOUDINARY_API_SECRET;

      const mockFile = {
        buffer: Buffer.from('test'),
        mimetype: 'image/png',
      } as Express.Multer.File;

      await expect(service.uploadFile(mockFile)).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it('should reject when Cloudinary returns neither error nor result', async () => {
      const mockFile = {
        buffer: Buffer.from('test'),
        mimetype: 'image/png',
      } as Express.Multer.File;

      const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
      uploadStreamMock.mockImplementation(
        (_options: UploadApiOptions, callback: UploadResponseCallback) => {
          callback(undefined, undefined);
          return { end: jest.fn() };
        },
      );

      await expect(service.uploadFile(mockFile)).rejects.toThrow(
        'Cloudinary returned empty result',
      );
    });

    it('should reject with Cloudinary error message if upload fails', async () => {
      const mockError = {
        message: 'Cloudinary error',
        name: 'Error',
        http_code: 500,
      } as UploadApiErrorResponse;
      const mockFile = {
        buffer: Buffer.from('test'),
        mimetype: 'image/jpeg',
      } as Express.Multer.File;

      const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
      uploadStreamMock.mockImplementation(
        (_options: UploadApiOptions, callback: UploadResponseCallback) => {
          callback(mockError, undefined);
          return { end: jest.fn() };
        },
      );

      await expect(service.uploadFile(mockFile)).rejects.toThrow(
        'Cloudinary error',
      );
    });

    it('should reject with fallback error message when Cloudinary error has empty message', async () => {
      const mockError = {
        message: '',
        name: 'Error',
        http_code: 500,
      } as UploadApiErrorResponse;
      const mockFile = {
        buffer: Buffer.from('test'),
        mimetype: 'image/jpeg',
      } as Express.Multer.File;

      const uploadStreamMock = cloudinary.uploader.upload_stream as jest.Mock;
      uploadStreamMock.mockImplementation(
        (_options: UploadApiOptions, callback: UploadResponseCallback) => {
          callback(mockError, undefined);
          return { end: jest.fn() };
        },
      );

      await expect(service.uploadFile(mockFile)).rejects.toThrow(
        'Cloudinary upload error',
      );
    });
  });
});
