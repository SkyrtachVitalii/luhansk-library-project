import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, Logger } from '@nestjs/common';
import type { UploadApiResponse } from 'cloudinary';
import type { Request } from 'express';
import {
  getMaxUploadSizeBytes,
  UploadController,
  uploadFileFilter,
} from './upload.controller';
import { UploadService } from './upload.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

describe('UploadController', () => {
  let controller: UploadController;
  let uploadFileMock: jest.Mock<
    Promise<UploadApiResponse>,
    [Express.Multer.File]
  >;
  let loggerErrorSpy: jest.SpyInstance;

  beforeEach(async () => {
    uploadFileMock = jest.fn<
      Promise<UploadApiResponse>,
      [Express.Multer.File]
    >();
    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadController],
      providers: [
        {
          provide: UploadService,
          useValue: { uploadFile: uploadFileMock },
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<UploadController>(UploadController);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
    jest.clearAllMocks();
  });

  describe('uploadFile', () => {
    it('should throw BadRequestException if no file uploaded', async () => {
      await expect(
        controller.uploadFile(undefined as unknown as Express.Multer.File),
      ).rejects.toThrow(
        new BadRequestException('Немає файлу для завантаження'),
      );
      expect(uploadFileMock).not.toHaveBeenCalled();
    });

    it('should upload file and return URL and public_id', async () => {
      const mockFile = {
        buffer: Buffer.from('test'),
        originalname: 'cover.png',
        mimetype: 'image/png',
      } as Express.Multer.File;

      const cloudinaryResponse = {
        secure_url: 'https://res.cloudinary.com/demo/image/upload/cover.png',
        public_id: 'luhansk_library_images/cover',
      } as UploadApiResponse;

      uploadFileMock.mockResolvedValue(cloudinaryResponse);

      const result = await controller.uploadFile(mockFile);

      expect(result).toEqual({
        message: 'Файл успішно завантажено',
        url: 'https://res.cloudinary.com/demo/image/upload/cover.png',
        public_id: 'luhansk_library_images/cover',
      });
      expect(uploadFileMock).toHaveBeenCalledWith(mockFile);
    });

    it('should throw BadRequestException when uploadService rejects', async () => {
      const mockFile = {
        buffer: Buffer.from('test'),
      } as Express.Multer.File;

      uploadFileMock.mockRejectedValue(new Error('Cloudinary unreachable'));

      await expect(controller.uploadFile(mockFile)).rejects.toThrow(
        new BadRequestException('Помилка при завантаженні файлу'),
      );
      expect(loggerErrorSpy).toHaveBeenCalled();
    });
  });

  describe('uploadFileFilter and size limit', () => {
    const originalMaxMb = process.env.UPLOAD_MAX_SIZE_MB;

    afterEach(() => {
      if (originalMaxMb === undefined) delete process.env.UPLOAD_MAX_SIZE_MB;
      else process.env.UPLOAD_MAX_SIZE_MB = originalMaxMb;
    });

    it('accepts allowed MIME types such as image/png and application/pdf', () => {
      const cb = jest.fn();
      uploadFileFilter(
        {} as Request,
        { mimetype: 'image/png' } as Express.Multer.File,
        cb,
      );
      expect(cb).toHaveBeenCalledWith(null, true);

      const cbPdf = jest.fn();
      uploadFileFilter(
        {} as Request,
        { mimetype: 'application/pdf' } as Express.Multer.File,
        cbPdf,
      );
      expect(cbPdf).toHaveBeenCalledWith(null, true);

      const cbDocx = jest.fn();
      uploadFileFilter(
        {} as Request,
        {
          mimetype:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        } as Express.Multer.File,
        cbDocx,
      );
      expect(cbDocx).toHaveBeenCalledWith(null, true);
    });

    it('rejects disallowed MIME types with BadRequestException', () => {
      const cb = jest.fn();
      uploadFileFilter(
        {} as Request,
        { mimetype: 'application/x-msdownload' } as Express.Multer.File,
        cb,
      );
      expect(cb).toHaveBeenCalledWith(expect.any(BadRequestException), false);
    });

    it('computes max upload size from UPLOAD_MAX_SIZE_MB with 4 MB default', () => {
      delete process.env.UPLOAD_MAX_SIZE_MB;
      expect(getMaxUploadSizeBytes()).toBe(4 * 1024 * 1024);

      process.env.UPLOAD_MAX_SIZE_MB = '10';
      expect(getMaxUploadSizeBytes()).toBe(10 * 1024 * 1024);
    });
  });
});
