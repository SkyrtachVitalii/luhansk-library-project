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
import { Post as PrismaPost, Role } from '@prisma/client';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

const oldPostIdPipe = new ParseIntPipe({
  exceptionFactory: () => new BadRequestException('Invalid ID format'),
});

@Controller('posts')
export class PostsController {
  private readonly logger = new Logger(PostsController.name);

  constructor(private readonly postsService: PostsService) {}

  @Post()
  @UseGuards(AuthGuard, RolesGuard)
  @Roles(Role.admin, Role.manager)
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
