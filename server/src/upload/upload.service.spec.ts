/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call */
import { Test, TestingModule } from '@nestjs/testing';
import { UploadService } from './upload.service';
import { BadRequestException } from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';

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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UploadService],
    }).compile();

    service = module.get<UploadService>(UploadService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('uploadFile', () => {
    it('should throw BadRequestException if no file provided', async () => {
      await expect(service.uploadFile(null as any)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should resolve with upload result if upload is successful', async () => {
      const mockResult = { secure_url: 'http://example.com/image.png' };
      const mockFile = { buffer: Buffer.from('test') } as Express.Multer.File;

      const mockUploadStream = jest.fn((options, callback) => {
        callback(null, mockResult);
        return { end: jest.fn() };
      });

      (cloudinary.uploader.upload_stream as jest.Mock) = mockUploadStream;

      const result = await service.uploadFile(mockFile);
      expect(result).toEqual(mockResult);
    });

    it('should reject with error if upload fails', async () => {
      const mockError = new Error('Cloudinary error');
      const mockFile = { buffer: Buffer.from('test') } as Express.Multer.File;

      const mockUploadStream = jest.fn((options, callback) => {
        callback(mockError, null);
        return { end: jest.fn() };
      });

      (cloudinary.uploader.upload_stream as jest.Mock) = mockUploadStream;

      await expect(service.uploadFile(mockFile)).rejects.toThrow(
        'Cloudinary error',
      );
    });
  });
});
