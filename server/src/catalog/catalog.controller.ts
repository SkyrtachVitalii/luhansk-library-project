import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import type { JwtPayload } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthGuard } from '../auth/guards/auth.guard';
import { OptionalAuthGuard } from '../auth/guards/optional-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CatalogService } from './catalog.service';
import { CatalogIdsDto } from './dto/catalog-ids.dto';
import {
  CatalogConfigResponseDto,
  CatalogRecordDetailDto,
  CatalogRecordItemDto,
  CatalogSearchResultDto,
  CatalogStatusResponseDto,
} from './dto/catalog-response.dto';
import { CatalogSearchDto } from './dto/catalog-search.dto';

@ApiTags('Catalog')
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('config')
  @ApiOperation({
    summary:
      'Отримати конфігурацію полів пошуку та фондів електронного каталогу',
  })
  @ApiOkResponse({ type: CatalogConfigResponseDto })
  getConfig() {
    return this.catalogService.getConfig();
  }

  @Post('search')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalAuthGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Пошук видань в електронному каталозі UniLib',
  })
  @ApiOkResponse({ type: CatalogSearchResultDto })
  search(@Body() dto: CatalogSearchDto, @CurrentUser() user?: JwtPayload) {
    return this.catalogService.search(dto, user);
  }

  @Get('records/:id')
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({
    summary: 'Отримати детальну картку видання та наявність примірників',
  })
  @ApiOkResponse({ type: CatalogRecordDetailDto })
  getRecordById(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user?: JwtPayload,
  ) {
    return this.catalogService.getRecordById(id, user);
  }

  @Post('records/batch')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalAuthGuard)
  @ApiOperation({
    summary:
      'Отримати список видань за масивом recno2 (для вкладки «Відібране»)',
  })
  @ApiOkResponse({ type: [CatalogRecordItemDto] })
  getRecordsBatch(
    @Body() dto: CatalogIdsDto,
    @CurrentUser() user?: JwtPayload,
  ) {
    return this.catalogService.getRecordsByIds(dto.ids, user);
  }

  @Post('export')
  @HttpCode(HttpStatus.OK)
  @UseGuards(OptionalAuthGuard)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @ApiOperation({
    summary: 'Експортувати відібрані записи у Word-сумісний файл (.doc)',
  })
  async exportRecords(
    @Body() dto: CatalogIdsDto,
    @Res() res: Response,
    @CurrentUser() user?: JwtPayload,
  ) {
    const buffer = await this.catalogService.exportRecords(dto.ids, user);
    res.setHeader('Content-Type', 'application/msword; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="catalog-selected.doc"',
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  }

  @Get('files/:recno')
  @UseGuards(AuthGuard)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('token')
  @ApiOperation({
    summary: 'Завантажити файл електронної бібліотеки (лише для авторизованих)',
  })
  async downloadFile(
    @Param('recno', ParseIntPipe) recno: number,
    @CurrentUser() user: JwtPayload,
    @Res() res: Response,
  ) {
    const file = await this.catalogService.downloadFile(recno, user);
    const encodedName = encodeURIComponent(file.filename);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodedName}`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(file.buffer);
  }

  @Get('status')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('token')
  @ApiOperation({
    summary:
      'Діагностика підключення до UniLib та статистика фондів (manager/admin)',
  })
  @ApiOkResponse({ type: CatalogStatusResponseDto })
  getStatus() {
    return this.catalogService.getStatus();
  }

  @Post('cache/clear')
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('token')
  @ApiOperation({
    summary: 'Очистити кеш метаданих та довідників UniLib (manager/admin)',
  })
  clearCache() {
    this.catalogService.clearCache();
    return { ok: true };
  }
}
