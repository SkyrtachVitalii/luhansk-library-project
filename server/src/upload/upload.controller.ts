import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpException,
  UseGuards,
  Logger,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { UploadService } from './upload.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

export const ALLOWED_UPLOAD_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
];

export function getMaxUploadSizeBytes(): number {
  const mb = Number(process.env.UPLOAD_MAX_SIZE_MB ?? 4);
  const validMb = Number.isFinite(mb) && mb > 0 ? mb : 4;
  return validMb * 1024 * 1024;
}

export function uploadFileFilter(
  _req: Request,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
): void {
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.mimetype)) {
    callback(
      new BadRequestException(
        'Непідтримуваний тип файлу. Дозволено: JPEG, PNG, WebP, GIF, PDF',
      ),
      false,
    );
    return;
  }
  callback(null, true);
}

@Controller('upload')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.admin, Role.manager)
export class UploadController {
  private readonly logger = new Logger(UploadController.name);

  constructor(private readonly uploadService: UploadService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: getMaxUploadSizeBytes() },
      fileFilter: uploadFileFilter,
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<{ message: string; url: string; public_id: string }> {
    if (!file) {
      throw new BadRequestException('Немає файлу для завантаження');
    }

    try {
      const result = await this.uploadService.uploadFile(file);
      return {
        message: 'Файл успішно завантажено',
        url: result.secure_url,
        public_id: result.public_id,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Upload failed: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Помилка при завантаженні файлу');
    }
  }
}
