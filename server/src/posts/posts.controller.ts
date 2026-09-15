import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { PostsService } from './posts.service.js';
import { CreatePostDto } from './dto/create-post.dto.js';
import { Post as PrismaPost } from '@prisma/client';

@Controller('posts')
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Post()
  async createPost(@Body() createPostDto: CreatePostDto): Promise<PrismaPost> {
    try {
      const savedPost = await this.postsService.create(createPostDto);
      return savedPost;
    } catch (error) {
      console.error(error);
      throw new BadRequestException('Не вдалося створити пост');
    }
  }

  @Get()
  async getAllPosts(
    @Query('page') page: string,
    @Query('limit') limit: string,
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
      console.error(error);
      throw new BadRequestException('Не вдалося отримати пости');
    }
  }

  @Get('old/:id')
  async getOneOldPost(@Param('id') id: string): Promise<PrismaPost> {
    try {
      const searchId = Number(id);
      if (isNaN(searchId)) {
        throw new BadRequestException('Invalid ID format');
      }
      return await this.postsService.findOneOld(searchId);
    } catch (error) {
      console.error(error);
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException('Не вдалося отримати пост');
    }
  }
}
