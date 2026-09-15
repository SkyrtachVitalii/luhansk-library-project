/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { PostsService } from './posts.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';

describe('PostsService', () => {
  let service: PostsService;
  let prisma: jest.Mocked<PrismaService>;

  beforeEach(async () => {
    const mockPrismaService = {
      post: {
        create: jest.fn(),
        count: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PostsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<PostsService>(PostsService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a post', async () => {
      const dto = {
        title: 'Test',
        content: 'Content',
        category: 'News',
        author: 'Author',
        tags: [],
      };
      const createdPost = { id: 1, ...dto, shortDescription: '', imageUrl: '' };

      (prisma.post.create as jest.Mock).mockResolvedValue(createdPost as any);

      const result = await service.create(dto);
      expect(result).toEqual(createdPost);
      expect(prisma.post.create).toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('should return paginated posts', async () => {
      const posts = [{ id: 1, title: 'Test' }];
      (prisma.post.count as jest.Mock).mockResolvedValue(1);
      (prisma.post.findMany as jest.Mock).mockResolvedValue(posts as any);

      const result = await service.findAll(1, 10, 'News', 'uk');

      expect(result).toEqual({
        data: posts,
        currentPage: 1,
        numberOfPages: 1,
        totalPosts: 1,
      });
      expect(prisma.post.count).toHaveBeenCalled();
      expect(prisma.post.findMany).toHaveBeenCalled();
    });
  });

  describe('findOneOld', () => {
    it('should throw NotFoundException if post not found', async () => {
      (prisma.post.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(service.findOneOld(999)).rejects.toThrow(NotFoundException);
    });

    it('should return a post by oldId', async () => {
      const post = { id: 1, oldId: 123, title: 'Test' };
      (prisma.post.findUnique as jest.Mock).mockResolvedValue(post as any);

      const result = await service.findOneOld(123);
      expect(result).toEqual(post);
      expect(prisma.post.findUnique).toHaveBeenCalledWith({
        where: { oldId: 123 },
      });
    });
  });
});
