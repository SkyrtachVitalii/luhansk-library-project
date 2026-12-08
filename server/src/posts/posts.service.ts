import { Injectable, NotFoundException } from '@nestjs/common';
import { Post, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';

export const DEFAULT_POSTS_LIMIT = 7;
export const MAX_POSTS_LIMIT = 100;

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createPostDto: CreatePostDto): Promise<Post> {
    return this.prisma.post.create({
      data: {
        title: createPostDto.title,
        shortDescription: '',
        content: createPostDto.content,
        imageUrl: '',
        category: createPostDto.category,
        author: createPostDto.author,
        tags: createPostDto.tags || [],
      },
    });
  }

  async findAll(page: number, limit: number, category?: string, lang?: string) {
    const normalizedPage = Number.isFinite(page) ? Math.floor(page) : 1;
    const currentPage = normalizedPage >= 1 ? normalizedPage : 1;

    const normalizedLimit = Number.isFinite(limit)
      ? Math.floor(limit)
      : DEFAULT_POSTS_LIMIT;
    const itemsPerPage =
      normalizedLimit >= 1
        ? Math.min(normalizedLimit, MAX_POSTS_LIMIT)
        : DEFAULT_POSTS_LIMIT;

    const filter: Prisma.PostWhereInput = {};
    if (category) {
      filter.category = category;
    }

    if (lang) {
      filter.lang = lang;
    }

    const skip = (currentPage - 1) * itemsPerPage;
    const [total, data] = await Promise.all([
      this.prisma.post.count({ where: filter }),
      this.prisma.post.findMany({
        where: filter,
        orderBy: { createdAt: 'desc' },
        take: itemsPerPage,
        skip,
      }),
    ]);

    return {
      data,
      currentPage,
      numberOfPages: Math.ceil(total / itemsPerPage),
      totalPosts: total,
    };
  }

  async findOneOld(oldId: number): Promise<Post> {
    const post = await this.prisma.post.findUnique({ where: { oldId } });
    if (!post) {
      throw new NotFoundException('Пост не знайдено');
    }
    return post;
  }
}
