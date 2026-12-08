import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  Logger,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { MediaAsset, Role } from '@prisma/client';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/auth.types';
import {
  getMaxUploadSizeBytes,
  uploadFileFilter,
} from '../upload/upload.controller';
import {
  MediaAssetResponseDto,
  MediaDeleteResponseDto,
  MediaSyncResponseDto,
  MediaUsageResponseDto,
  PaginatedMediaResponseDto,
} from './dto/media-response.dto';
import { MediaFilterType, MediaService, MediaUsagePost } from './media.service';

const intIdPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Invalid ID format'),
});

const parseFilterType = (raw?: string): MediaFilterType => {
  if (raw === 'image' || raw === 'pdf' || raw === 'file') {
    return raw;
  }
  return 'all';
};

@ApiTags('Media')
@ApiBearerAuth('bearer')
@ApiCookieAuth('cookie')
@ApiUnauthorizedResponse({ description: 'Authentication required' })
@Controller('media')
@UseGuards(AuthGuard, RolesGuard)
export class MediaController {
  private readonly logger = new Logger(MediaController.name);

  constructor(private readonly mediaService: MediaService) {}

  @Get()
  @Roles(Role.admin, Role.manager)
  @ApiOperation({
    summary:
      'Отримання пагінованого списку медіафайлів (тільки admin або manager)',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({
    name: 'type',
    required: false,
    enum: ['all', 'image', 'pdf', 'file'],
  })
  @ApiQuery({ name: 'folder', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiOkResponse({ type: PaginatedMediaResponseDto })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  async getMedia(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('type') type?: string,
    @Query('folder') folder?: string,
    @Query('search') search?: string,
  ): Promise<{
    data: MediaAsset[];
    currentPage: number;
    numberOfPages: number;
    totalItems: number;
    folders: string[];
  }> {
    try {
      return await this.mediaService.findAll({
        page: Number(page),
        limit: Number(limit),
        type: parseFilterType(type),
        folder,
        search,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to list media: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати медіафайли');
    }
  }

  @Post('upload')
  @Roles(Role.admin, Role.manager)
  @ApiOperation({
    summary:
      'Завантаження файлу в Cloudinary із записом у Медіатеку (admin або manager)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: { type: 'string', format: 'binary' },
        folder: { type: 'string', example: 'news' },
        alt: { type: 'string', example: 'Обкладинка заходу' },
      },
    },
  })
  @ApiCreatedResponse({ type: MediaAssetResponseDto })
  @ApiBadRequestResponse({ description: 'Помилка завантаження файлу' })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: getMaxUploadSizeBytes() },
      fileFilter: uploadFileFilter,
    }),
  )
  async uploadMedia(
    @UploadedFile() file: Express.Multer.File,
    @Body('folder') folder?: string,
    @Body('alt') alt?: string,
    @CurrentUser() user?: JwtPayload,
  ): Promise<MediaAsset> {
    if (!file) {
      throw new BadRequestException('Немає файлу для завантаження');
    }

    try {
      return await this.mediaService.upload(file, {
        folder,
        alt,
        userId: user?.userId,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Media upload failed: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Помилка при завантаженні файлу');
    }
  }

  @Post('sync')
  @Roles(Role.admin)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Синхронізація існуючих файлів із Cloudinary в БД (тільки admin)',
  })
  @ApiQuery({ name: 'prefix', required: false, type: String })
  @ApiOkResponse({ type: MediaSyncResponseDto })
  @ApiForbiddenResponse({ description: 'Доступ лише для ролі admin' })
  async syncCloudinary(@Query('prefix') prefix?: string): Promise<{
    message: string;
    scanned: number;
    created: number;
    updated: number;
  }> {
    try {
      return await this.mediaService.syncFromCloudinary(prefix);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Media sync failed: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException(
        'Не вдалося синхронізувати файли з Cloudinary',
      );
    }
  }

  @Get(':id/usage')
  @Roles(Role.admin, Role.manager)
  @ApiOperation({
    summary: 'Перевірка використання медіафайлу в публікаціях',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ type: MediaUsageResponseDto })
  @ApiNotFoundResponse({ description: 'Медіафайл не знайдено' })
  async getMediaUsage(@Param('id', intIdPipe) id: number): Promise<{
    assetId: number;
    url: string;
    usedInPosts: MediaUsagePost[];
  }> {
    try {
      return await this.mediaService.findUsage(id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Media usage check failed id=${id}: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося перевірити використання файлу');
    }
  }

  @Delete(':id')
  @Roles(Role.admin, Role.manager)
  @ApiOperation({
    summary:
      'Видалення медіафайлу з Cloudinary та БД (з попередженням при використанні в постах)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiQuery({ name: 'force', required: false, type: Boolean })
  @ApiOkResponse({ type: MediaDeleteResponseDto })
  @ApiConflictResponse({
    description: 'Файл використовується в постах (передайте ?force=true)',
  })
  @ApiNotFoundResponse({ description: 'Медіафайл не знайдено' })
  async deleteMedia(
    @Param('id', intIdPipe) id: number,
    @Query('force') force?: string,
  ): Promise<{ message: string; deletedId: number; publicId: string }> {
    try {
      return await this.mediaService.remove(id, force === 'true');
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Media delete failed id=${id}: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося видалити медіафайл');
    }
  }
}
