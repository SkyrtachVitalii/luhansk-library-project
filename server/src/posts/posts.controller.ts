import {
  Controller,
  Get,
  Post,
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
import { Post as PrismaPost, Role } from '@prisma/client';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import {
  PaginatedPostsResponseDto,
  PostResponseDto,
} from './dto/post-response.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

const oldPostIdPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Invalid ID format'),
});

@ApiTags('Posts')
@Controller('posts')
export class PostsController {
  private readonly logger = new Logger(PostsController.name);

  constructor(private readonly postsService: PostsService) {}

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
  async createPost(@Body() createPostDto: CreatePostDto): Promise<PrismaPost> {
    try {
      const savedPost = await this.postsService.create(createPostDto);
      return savedPost;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to create post: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося створити пост');
    }
  }

  @Get()
  @ApiOperation({ summary: 'Отримання пагінованого списку постів' })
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
  @ApiOkResponse({ type: PaginatedPostsResponseDto })
  @ApiBadRequestResponse({ description: 'Не вдалося отримати пости' })
  async getAllPosts(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('category') category?: string,
    @Query('lang') lang?: string,
  ): Promise<{
    data: PrismaPost[];
    currentPage: number;
    numberOfPages: number;
    totalPosts: number;
  }> {
    try {
      return await this.postsService.findAll(
        Number(page),
        Number(limit),
        category,
        lang,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch posts: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати пости');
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
  async getOneOldPost(
    @Param('id', oldPostIdPipe) id: number,
  ): Promise<PrismaPost> {
    try {
      return await this.postsService.findOneOld(id);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Failed to fetch old post id=${id}: ${message}`);
      if (error instanceof HttpException) throw error;
      throw new BadRequestException('Не вдалося отримати пост');
    }
  }
}
