import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { Post, Prisma } from '@prisma/client';
import { CreatePostDto } from './dto/create-post.dto.js';

@Injectable()
export class PostsService {
  constructor(private prisma: PrismaService) {}

  async create(createPostDto: CreatePostDto): Promise<Post> {
    return this.prisma.post.create({
      data: {
        title: createPostDto.title,
        shortDescription: '', // Dummy since it was not in old body but Prisma needs it
        content: createPostDto.content,
        imageUrl: '', // Dummy
        category: createPostDto.category,
        author: createPostDto.author,
        tags: createPostDto.tags || [],
      },
    });
  }

  async findAll(page: number, limit: number, category?: string, lang?: string) {
    const currentPage = page || 1;
    const itemsPerPage = limit || 7;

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
