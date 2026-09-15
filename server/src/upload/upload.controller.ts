import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UploadService } from './upload.service.js';
import type { UploadApiResponse } from 'cloudinary';

@Controller('upload')
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<{ message: string; url: string; public_id: string }> {
    if (!file) {
      throw new BadRequestException('Немає файлу для завантаження');
    }

    try {
      const rawResult = await this.uploadService.uploadFile(file);
      const result = rawResult as UploadApiResponse;
      return {
        message: 'Файл успішно завантажено',
        url: result.secure_url,
        public_id: result.public_id,
      };
    } catch (error) {
      console.error(error);
      throw new BadRequestException('Помилка при завантаженні файлу');
    }
  }
}
