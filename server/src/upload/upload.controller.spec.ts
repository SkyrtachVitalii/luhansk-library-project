/* eslint-disable @typescript-eslint/unbound-method, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

describe('UploadController', () => {
  let controller: UploadController;
  let uploadService: jest.Mocked<UploadService>;

  beforeEach(async () => {
    const mockUploadService = {
      uploadFile: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadController],
      providers: [
        { provide: UploadService, useValue: mockUploadService },
        { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(AdminGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<UploadController>(UploadController);
    uploadService = module.get(UploadService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('uploadFile', () => {
    it('should throw error if no file uploaded', async () => {
      try {
        await controller.uploadFile(null as any);
      } catch (e: any) {
        expect(e.message).toBe('Немає файлу для завантаження');
      }
    });

    it('should upload file and return URL', async () => {
      const mockFile = { buffer: Buffer.from('test') } as Express.Multer.File;

      uploadService.uploadFile.mockResolvedValue({
        secure_url: 'http://example.com/image.png',
        public_id: '123',
      } as any);

      const result = await controller.uploadFile(mockFile);

      expect(result).toEqual({
        message: 'Файл успішно завантажено',
        url: 'http://example.com/image.png',
        public_id: '123',
      });
      expect(uploadService.uploadFile).toHaveBeenCalledWith(mockFile);
    });
  });
});
