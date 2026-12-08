/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { Post } from '@prisma/client';
import { MAX_POSTS_LIMIT, PostsService } from './posts.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../prisma/prisma.mock';
import { CreatePostDto } from './dto/create-post.dto';

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  title: 'Test Post',
  shortDescription: '',
  content: 'Test Content',
  imageUrl: '',
  category: 'News',
  lang: 'uk',
  viewsCount: 0,
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  updatedAt: new Date('2025-01-01T00:00:00.000Z'),
  author: 'Author',
  tags: [],
  oldId: null,
  originalData: null,
  ...overrides,
});

describe('PostsService', () => {
  let service: PostsService;
  let prisma: MockPrismaService;

  beforeEach(async () => {
    prisma = createMockPrismaService();

    const module: TestingModule = await Test.createTestingModule({
      providers: [PostsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<PostsService>(PostsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a post with explicit tags', async () => {
      const dto: CreatePostDto = {
        title: 'Test Post',
        content: 'Test Content',
        category: 'News',
        author: 'Author',
        tags: ['library', 'news'],
      };
      const createdPost = makePost({ tags: ['library', 'news'] });
      prisma.post.create.mockResolvedValue(createdPost);

      const result = await service.create(dto);

      expect(result).toEqual(createdPost);
      expect(prisma.post.create).toHaveBeenCalledWith({
        data: {
          title: 'Test Post',
          shortDescription: '',
          content: 'Test Content',
          imageUrl: '',
          category: 'News',
          author: 'Author',
          tags: ['library', 'news'],
        },
      });
    });

    it('should default tags to empty array when omitted', async () => {
      const dto: CreatePostDto = {
        title: 'No Tags',
        content: 'Body',
        category: 'Events',
        author: 'Admin',
      };
      const createdPost = makePost({
        title: 'No Tags',
        content: 'Body',
        category: 'Events',
        author: 'Admin',
        tags: [],
      });
      prisma.post.create.mockResolvedValue(createdPost);

      const result = await service.create(dto);

      expect(result).toEqual(createdPost);
      expect(prisma.post.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ tags: [] }) as Record<string, unknown>,
      });
    });
  });

  describe('findAll', () => {
    it('should return paginated posts with category and lang filters', async () => {
      const posts = [makePost()];
      prisma.post.count.mockResolvedValue(15);
      prisma.post.findMany.mockResolvedValue(posts);

      const result = await service.findAll(2, 5, 'News', 'uk');

      expect(result).toEqual({
        data: posts,
        currentPage: 2,
        numberOfPages: 3,
        totalPosts: 15,
      });
      expect(prisma.post.count).toHaveBeenCalledWith({
        where: { category: 'News', lang: 'uk' },
      });
      expect(prisma.post.findMany).toHaveBeenCalledWith({
        where: { category: 'News', lang: 'uk' },
        orderBy: { createdAt: 'desc' },
        take: 5,
        skip: 5,
      });
    });

    it('should apply default page=1, limit=7, and empty filter when params are omitted or NaN', async () => {
      const posts = [makePost()];
      prisma.post.count.mockResolvedValue(1);
      prisma.post.findMany.mockResolvedValue(posts);

      const result = await service.findAll(Number.NaN, 0);

      expect(result).toEqual({
        data: posts,
        currentPage: 1,
        numberOfPages: 1,
        totalPosts: 1,
      });
      expect(prisma.post.count).toHaveBeenCalledWith({ where: {} });
      expect(prisma.post.findMany).toHaveBeenCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        take: 7,
        skip: 0,
      });
    });

    it('should clamp negative page/limit, floor floats, and cap limit at MAX_POSTS_LIMIT', async () => {
      prisma.post.count.mockResolvedValue(250);
      prisma.post.findMany.mockResolvedValue([]);

      const negativeResult = await service.findAll(-5, -10);
      expect(negativeResult.currentPage).toBe(1);
      expect(prisma.post.findMany).toHaveBeenLastCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        take: 7,
        skip: 0,
      });

      const hugeLimitResult = await service.findAll(2.9, 999999);
      expect(hugeLimitResult.currentPage).toBe(2);
      expect(prisma.post.findMany).toHaveBeenLastCalledWith({
        where: {},
        orderBy: { createdAt: 'desc' },
        take: MAX_POSTS_LIMIT,
        skip: MAX_POSTS_LIMIT,
      });
    });
  });

  describe('findOneOld', () => {
    it('should throw NotFoundException if post not found', async () => {
      prisma.post.findUnique.mockResolvedValue(null);

      await expect(service.findOneOld(999)).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );
    });

    it('should return a post by oldId', async () => {
      const post = makePost({ oldId: 123 });
      prisma.post.findUnique.mockResolvedValue(post);

      const result = await service.findOneOld(123);

      expect(result).toEqual(post);
      expect(prisma.post.findUnique).toHaveBeenCalledWith({
        where: { oldId: 123 },
      });
    });
  });
});
