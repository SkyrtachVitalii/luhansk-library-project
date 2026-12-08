import {
  Controller,
  Post,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
  HttpException,
  UseGuards,
  Logger,
  Optional,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { MediaResourceType, Role } from '@prisma/client';
import { UploadService } from './upload.service';
import { UploadResponseDto } from './dto/upload-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';

export const ALLOWED_UPLOAD_MIME_TYPES: readonly string[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
  'application/zip',
  'application/x-zip-compressed',
];

export const DEFAULT_UPLOAD_FOLDER = 'luhansk_library_images';

export function getMaxUploadSizeBytes(): number {
  const mb = Number(process.env.UPLOAD_MAX_SIZE_MB ?? 4);
  const validMb = Number.isFinite(mb) && mb > 0 ? mb : 4;
  return validMb * 1024 * 1024;
}

export function decodeOriginalFilename(rawName?: string): string {
  if (!rawName) return 'file';
  // Multer може декодувати UTF-8 імена файлів як latin1
  const looksLatin1Utf8 = /[\u00C0-\u00FF]/.test(rawName);
  if (looksLatin1Utf8) {
    try {
      const converted = Buffer.from(rawName, 'latin1').toString('utf8');
      if (converted && !converted.includes('\uFFFD')) {
        return converted.slice(0, 200);
      }
    } catch {
      // Fallback to original name
    }
  }
  return rawName.slice(0, 200);
}

export function uploadFileFilter(
  _req: Request,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
): void {
  if (!ALLOWED_UPLOAD_MIME_TYPES.includes(file.mimetype)) {
    callback(
      new BadRequestException(
        'Непідтримуваний тип файлу. Дозволено: JPEG, PNG, WebP, GIF, PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, CSV, ZIP',
      ),
      false,
    );
    return;
  }
  callback(null, true);
}

@ApiTags('Upload')
@ApiBearerAuth('bearer')
@ApiCookieAuth('cookie')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@ApiForbiddenResponse({
  description: 'Доступ лише для ролей admin або manager',
})
@Controller('upload')
@UseGuards(AuthGuard, RolesGuard)
@Roles(Role.admin, Role.manager)
export class UploadController {
  private readonly logger = new Logger(UploadController.name);

  constructor(
    private readonly uploadService: UploadService,
    @Optional() private readonly prisma?: PrismaService,
  ) {}

  @Post()
  @ApiOperation({
    summary:
      'Завантаження зображення, PDF або документа у Cloudinary (тільки admin або manager)',
    description:
      'Приймає multipart/form-data з полем `file`. Дозволені MIME-типи: JPEG, PNG, WebP, GIF, PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT, CSV, ZIP. Макс. розмір — `UPLOAD_MAX_SIZE_MB` MB (за замовчуванням 4 MB).',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Зображення, PDF або документ',
        },
      },
    },
  })
  @ApiCreatedResponse({ type: UploadResponseDto })
  @ApiBadRequestResponse({
    description:
      'Файл відсутній, непідтримуваний MIME-тип або помилка завантаження в Cloudinary',
  })
  @ApiPayloadTooLargeResponse({
    description: 'Розмір файлу перевищує ліміт UPLOAD_MAX_SIZE_MB',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: getMaxUploadSizeBytes() },
      fileFilter: uploadFileFilter,
    }),
  )
  async uploadFile(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user?: JwtPayload,
  ): Promise<{ message: string; url: string; public_id: string }> {
    if (!file) {
      throw new BadRequestException('Немає файлу для завантаження');
    }

    try {
      const result = await this.uploadService.uploadFile(file);

      if (this.prisma?.mediaAsset) {
        const isImage = file.mimetype.startsWith('image/');
        const resourceType: MediaResourceType = isImage
          ? MediaResourceType.image
          : MediaResourceType.raw;
        await this.prisma.mediaAsset.upsert({
          where: { publicId: result.public_id },
          create: {
            publicId: result.public_id,
            url: result.secure_url,
            resourceType,
            mimeType: file.mimetype,
            originalName: decodeOriginalFilename(file.originalname),
            folder: DEFAULT_UPLOAD_FOLDER,
            bytes: result.bytes ?? file.size ?? 0,
            width: result.width ?? null,
            height: result.height ?? null,
            uploadedById: user?.userId ?? null,
          },
          update: {
            url: result.secure_url,
            resourceType,
            mimeType: file.mimetype,
            bytes: result.bytes ?? file.size ?? 0,
            width: result.width ?? null,
            height: result.height ?? null,
          },
        });
      }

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
