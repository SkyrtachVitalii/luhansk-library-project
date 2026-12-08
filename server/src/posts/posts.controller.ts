import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  BadRequestException,
  HttpException,
  UseGuards,
  ParseIntPipe,
  Logger,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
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
import { Throttle } from '@nestjs/throttler';
import { Post as PrismaPost, Role } from '@prisma/client';
import { PostsService } from './posts.service';
import {
  ADMIN_POST_STATUS_FILTER,
  ADMIN_POST_STATUS_FILTERS,
  AdminPostStatusFilter,
  isAdminPostStatusFilter,
} from './types/post-content.types';
import { LinkPreviewResult, LinkPreviewService } from './link-preview.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import {
  LinkPreviewRequestDto,
  LinkPreviewResponseDto,
} from './dto/link-preview.dto';
import {
  DeletePostResponseDto,
  PaginatedPostsResponseDto,
  PostResponseDto,
} from './dto/post-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { JwtPayload } from '../auth/auth.types';

const intIdPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Invalid ID format'),
});

const parseAdminStatus = (raw?: string): AdminPostStatusFilter | undefined => {
  if (!raw) return ADMIN_POST_STATUS_FILTER.all;
  return isAdminPostStatusFilter(raw) ? raw : undefined;
};

@ApiTags('Posts')
@Controller('posts')
export class PostsController {
  private readonly logger = new Logger(PostsController.name);

  constructor(
    private readonly postsService: PostsService,
    private readonly linkPreviewService: LinkPreviewService,
  ) {}

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('cookie')
  @ApiOperation({
    summary: 'Створення нового поста (тільки admin або manager)',
  })
  @ApiCreatedResponse({ type: PostResponseDto })
  @ApiBadRequestResponse({
    description: 'Невалідні дані або помилка збереження поста',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  async createPost(
    @Body() createPostDto: CreatePostDto,
    @CurrentUser() user?: JwtPayload,
  ): Promise<PrismaPost> {
    try {
      return await this.postsService.create(createPostDto, user);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to create post: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося створити пост');
    }
  }

  @Post('link-preview')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('cookie')
  @ApiOperation({
    summary:
      'Отримання OpenGraph-метаданих зовнішнього посилання (тільки admin або manager)',
  })
  @ApiOkResponse({ type: LinkPreviewResponseDto })
  @ApiBadRequestResponse({
    description: 'Невалідний або заблокований URL',
  })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  async previewLink(
    @Body() dto: LinkPreviewRequestDto,
  ): Promise<LinkPreviewResult> {
    try {
      return await this.linkPreviewService.fetchPreview(dto.url);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch link preview: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати прев’ю посилання');
    }
  }

  @Get('admin')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('cookie')
  @ApiOperation({
    summary:
      'Отримання пагінованого списку всіх постів для адмін-панелі (включно з чернетками)',
  })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'category', required: false, type: String })
  @ApiQuery({ name: 'lang', required: false, type: String })
  @ApiQuery({ name: 'tag', required: false, type: String })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: [...ADMIN_POST_STATUS_FILTERS],
  })
  @ApiOkResponse({ type: PaginatedPostsResponseDto })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  async getAdminPosts(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') category?: string,
    @Query('lang') lang?: string,
    @Query('tag') tag?: string,
    @Query('search') search?: string,
    @Query('status') status?: string,
  ): Promise<{
    data: PrismaPost[];
    currentPage: number;
    numberOfPages: number;
    totalPosts: number;
  }> {
    try {
      return await this.postsService.findAllAdmin({
        page: Number(page),
        limit: Number(limit),
        category,
        lang,
        tag,
        search,
        status: parseAdminStatus(status),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch admin posts: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати пости');
    }
  }

  @Get('admin/:id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('cookie')
  @ApiOperation({
    summary: 'Отримання поста за ID для редагування в адмін-панелі',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ type: PostResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid ID format' })
  @ApiNotFoundResponse({ description: 'Пост не знайдено' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  async getOneAdminPost(
    @Param('id', intIdPipe) id: number,
  ): Promise<PrismaPost> {
    try {
      return await this.postsService.findOneAdmin(id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch admin post id=${id}: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати пост');
    }
  }

  @Get('by-slug/:slugOrId')
  @ApiOperation({
    summary: 'Отримання опублікованого поста за slug, oldId або id',
  })
  @ApiParam({ name: 'slugOrId', type: String })
  @ApiOkResponse({ type: PostResponseDto })
  @ApiNotFoundResponse({ description: 'Пост не знайдено' })
  async getBySlugOrId(
    @Param('slugOrId') slugOrId: string,
  ): Promise<PrismaPost> {
    try {
      return await this.postsService.findBySlugOrId(slugOrId);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Failed to fetch post slugOrId=${slugOrId}: ${message}`,
      );
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати пост');
    }
  }

  @Get('old/:id')
  @ApiOperation({ summary: 'Отримання архівного поста за його oldId' })
  @ApiParam({
    name: 'id',
    type: Number,
    description: 'Цілочисельний архівний ідентифікатор (oldId)',
    example: 123,
  })
  @ApiOkResponse({ type: PostResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid ID format' })
  @ApiNotFoundResponse({ description: 'Пост не знайдено' })
  async getOneOldPost(@Param('id', intIdPipe) id: number): Promise<PrismaPost> {
    try {
      return await this.postsService.findOneOld(id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch old post id=${id}: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати пост');
    }
  }

  @Get()
  @ApiOperation({
    summary: 'Отримання пагінованого списку опублікованих постів',
  })
  @ApiQuery({
    name: 'page',
    required: false,
    type: Number,
    description: 'Номер сторінки (>= 1, за замовчуванням 1)',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    type: Number,
    description: 'Кількість постів на сторінці (1..100, за замовчуванням 7)',
  })
  @ApiQuery({
    name: 'category',
    required: false,
    type: String,
    description: 'Фільтр за категорією',
  })
  @ApiQuery({
    name: 'lang',
    required: false,
    type: String,
    description: 'Фільтр за мовою (наприклад, uk або en)',
  })
  @ApiQuery({
    name: 'tag',
    required: false,
    type: String,
    description: 'Фільтр за тегом',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Пошук за заголовком або коротким описом',
  })
  @ApiQuery({
    name: 'homeOnly',
    required: false,
    type: Boolean,
    description: 'Тільки пости, дозволені для головної сторінки',
  })
  @ApiOkResponse({ type: PaginatedPostsResponseDto })
  @ApiBadRequestResponse({ description: 'Не вдалося отримати пости' })
  async getAllPosts(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') category?: string,
    @Query('lang') lang?: string,
    @Query('tag') tag?: string,
    @Query('search') search?: string,
    @Query('homeOnly') homeOnly?: string,
  ): Promise<{
    data: PrismaPost[];
    currentPage: number;
    numberOfPages: number;
    totalPosts: number;
  }> {
    try {
      return await this.postsService.findAll({
        page: Number(page),
        limit: Number(limit),
        category,
        lang,
        tag,
        search,
        homeOnly: homeOnly === 'true',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch posts: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати пости');
    }
  }

  @Patch(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('cookie')
  @ApiOperation({
    summary: 'Оновлення поста (тільки admin або manager)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ type: PostResponseDto })
  @ApiBadRequestResponse({ description: 'Невалідні дані або ID' })
  @ApiNotFoundResponse({ description: 'Пост не знайдено' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  async updatePost(
    @Param('id', intIdPipe) id: number,
    @Body() updatePostDto: UpdatePostDto,
  ): Promise<PrismaPost> {
    try {
      return await this.postsService.update(id, updatePostDto);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to update post id=${id}: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося оновити пост');
    }
  }

  @Delete(':id')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
  @ApiBearerAuth('bearer')
  @ApiCookieAuth('cookie')
  @ApiOperation({
    summary: 'Видалення поста (тільки admin або manager)',
  })
  @ApiParam({ name: 'id', type: Number })
  @ApiOkResponse({ type: DeletePostResponseDto })
  @ApiBadRequestResponse({ description: 'Invalid ID format' })
  @ApiNotFoundResponse({ description: 'Пост не знайдено' })
  @ApiUnauthorizedResponse({ description: 'Authentication required' })
  @ApiForbiddenResponse({
    description: 'Доступ лише для ролей admin або manager',
  })
  async deletePost(
    @Param('id', intIdPipe) id: number,
  ): Promise<{ message: string; deletedId: number }> {
    try {
      return await this.postsService.remove(id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to delete post id=${id}: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося видалити пост');
    }
  }
}
