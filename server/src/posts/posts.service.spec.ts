/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Post, PostContentFormat, PostStatus, Role } from '@prisma/client';
import {
  ADMIN_POST_STATUS_FILTER,
  MAX_POSTS_LIMIT,
  PostsService,
} from './posts.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../prisma/prisma.mock';
import { CreatePostDto } from './dto/create-post.dto';

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  slug: 'test-post',
  title: 'Test Post',
  shortDescription: '',
  content: 'Test Content',
  contentFormat: PostContentFormat.legacy_html,
  contentJson: null,
  imageUrl: '',
  coverConfig: null,
  category: 'news',
  lang: 'uk',
  status: PostStatus.published,
  showOnHome: true,
  viewsCount: 0,
  publishedAt: new Date('2025-01-01T00:00:00.000Z'),
  createdAt: new Date('2025-01-01T00:00:00.000Z'),
  updatedAt: new Date('2025-01-01T00:00:00.000Z'),
  author: 'Author',
  authorId: null,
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
    prisma.post.findFirst.mockResolvedValue(null);

    const module: TestingModule = await Test.createTestingModule({
      providers: [PostsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<PostsService>(PostsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a tiptap_json post, auto-extract shortDescription, resolve slider imageUrl and unique slug', async () => {
      const dto: CreatePostDto = {
        title: 'Книжкова виставка',
        category: 'news',
        contentFormat: PostContentFormat.tiptap_json,
        contentJson: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Запрошуємо всіх читачів!' }],
            },
          ],
        },
        coverConfig: {
          mode: 'slider',
          effect: 'fade',
          slides: [
            { url: 'https://res.cloudinary.com/demo/image/upload/slide1.jpg' },
          ],
        },
        tags: ['новини', ' Новини ', 'виставка'],
      };

      prisma.user.findUnique.mockResolvedValue({
        firstName: 'Олена',
        lastName: 'Коваль',
      } as never);
      const createdPost = makePost({
        id: 2,
        slug: 'knyzhkova-vystavka',
        title: 'Книжкова виставка',
        shortDescription: 'Запрошуємо всіх читачів!',
        contentFormat: PostContentFormat.tiptap_json,
        imageUrl: 'https://res.cloudinary.com/demo/image/upload/slide1.jpg',
        author: 'Олена Коваль',
        authorId: 5,
        tags: ['новини', 'виставка'],
      });
      prisma.post.create.mockResolvedValue(createdPost);

      const result = await service.create(dto, {
        userId: 5,
        role: Role.manager,
      });

      expect(result).toEqual(createdPost);
      expect(prisma.post.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          slug: 'knyzhkova-vystavka',
          title: 'Книжкова виставка',
          shortDescription: 'Запрошуємо всіх читачів!',
          content: 'Запрошуємо всіх читачів!',
          contentFormat: PostContentFormat.tiptap_json,
          imageUrl: 'https://res.cloudinary.com/demo/image/upload/slide1.jpg',
          author: 'Олена Коваль',
          authorId: 5,
          tags: ['новини', 'виставка'],
          status: PostStatus.published,
          showOnHome: true,
        }) as Record<string, unknown>,
      });
    });

    it('should append numeric suffix when generated slug already exists', async () => {
      prisma.post.findFirst
        .mockResolvedValueOnce({ id: 99 } as never)
        .mockResolvedValueOnce(null);
      prisma.post.create.mockResolvedValue(makePost({ slug: 'test-post-2' }));

      await service.create({
        title: 'Test Post',
        content: '<p>Body</p>',
        category: 'news',
        author: 'Admin',
      });

      expect(prisma.post.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          slug: 'test-post-2',
        }) as Record<string, unknown>,
      });
    });

    it('should default showOnHome=false for static page categories', async () => {
      prisma.post.create.mockResolvedValue(
        makePost({ category: 'about', showOnHome: false }),
      );

      await service.create({
        title: 'Про бібліотеку',
        content: '<p>Опис</p>',
        category: 'about',
        author: 'Admin',
      });

      expect(prisma.post.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          showOnHome: false,
        }) as Record<string, unknown>,
      });
    });

    it('should reject empty content for legacy_html', async () => {
      await expect(
        service.create({
          title: 'Empty',
          category: 'news',
          author: 'Admin',
          content: '   ',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should support scheduled future publishedAt, backdated past publishedAt, and draft with preserved publishedAt', async () => {
      const futureIso = '2099-05-01T10:30:00.000Z';
      prisma.post.create.mockResolvedValueOnce(
        makePost({
          status: PostStatus.published,
          publishedAt: new Date(futureIso),
        }),
      );

      await service.create({
        title: 'Запланований пост',
        content: '<p>Анонс</p>',
        category: 'news',
        author: 'Admin',
        status: PostStatus.published,
        publishedAt: futureIso,
      });

      expect(prisma.post.create).toHaveBeenLastCalledWith({
        data: expect.objectContaining({
          status: PostStatus.published,
          publishedAt: new Date(futureIso),
        }) as Record<string, unknown>,
      });

      const pastIso = '2020-01-15T08:00:00.000Z';
      prisma.post.create.mockResolvedValueOnce(
        makePost({
          status: PostStatus.published,
          publishedAt: new Date(pastIso),
        }),
      );

      await service.create({
        title: 'Пост із минулою датою',
        content: '<p>Історія</p>',
        category: 'news',
        author: 'Admin',
        status: PostStatus.published,
        publishedAt: pastIso,
      });

      expect(prisma.post.create).toHaveBeenLastCalledWith({
        data: expect.objectContaining({
          status: PostStatus.published,
          publishedAt: new Date(pastIso),
        }) as Record<string, unknown>,
      });

      prisma.post.create.mockResolvedValueOnce(
        makePost({
          status: PostStatus.draft,
          publishedAt: new Date(futureIso),
        }),
      );

      await service.create({
        title: 'Чернетка з датою',
        content: '<p>Чернетка</p>',
        category: 'news',
        author: 'Admin',
        status: PostStatus.draft,
        publishedAt: futureIso,
      });

      expect(prisma.post.create).toHaveBeenLastCalledWith({
        data: expect.objectContaining({
          status: PostStatus.draft,
          publishedAt: new Date(futureIso),
        }) as Record<string, unknown>,
      });
    });

    it('should reject invalid publishedAt date string on create', async () => {
      await expect(
        service.create({
          title: 'Bad Date',
          content: '<p>Body</p>',
          category: 'news',
          author: 'Admin',
          publishedAt: 'not-a-date',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findAll', () => {
    it('should return only published posts with publishedAt <= now, filters, and publishedAt DESC sort', async () => {
      const posts = [makePost()];
      prisma.post.count.mockResolvedValue(15);
      prisma.post.findMany.mockResolvedValue(posts);

      const result = await service.findAll({
        page: 2,
        limit: 5,
        category: 'news',
        lang: 'uk',
        tag: 'виставка',
      });

      expect(result).toEqual({
        data: posts,
        currentPage: 2,
        numberOfPages: 3,
        totalPosts: 15,
      });
      expect(prisma.post.count).toHaveBeenCalledWith({
        where: {
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
          category: 'news',
          lang: 'uk',
          tags: { has: 'виставка' },
        },
      });
    });

    it('should exclude static categories and require showOnHome when homeOnly=true', async () => {
      prisma.post.count.mockResolvedValue(0);
      prisma.post.findMany.mockResolvedValue([]);

      await service.findAll({ homeOnly: true, lang: 'uk' });

      expect(prisma.post.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
          showOnHome: true,
          lang: 'uk',
          category: { notIn: expect.any(Array) as string[] },
        }) as Record<string, unknown>,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: 7,
        skip: 0,
      });
    });

    it('should clamp negative page/limit and cap limit at MAX_POSTS_LIMIT', async () => {
      prisma.post.count.mockResolvedValue(250);
      prisma.post.findMany.mockResolvedValue([]);

      const negativeResult = await service.findAll({ page: -5, limit: -10 });
      expect(negativeResult.currentPage).toBe(1);

      const hugeLimitResult = await service.findAll({
        page: 2.9,
        limit: 999999,
      });
      expect(hugeLimitResult.currentPage).toBe(2);
      expect(prisma.post.findMany).toHaveBeenLastCalledWith({
        where: {
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: MAX_POSTS_LIMIT,
        skip: MAX_POSTS_LIMIT,
      });
    });
  });

  describe('findAllAdmin', () => {
    it('filters scheduled posts with publishedAt > now and live published with publishedAt <= now', async () => {
      prisma.post.count.mockResolvedValue(1);
      prisma.post.findMany.mockResolvedValue([makePost()]);

      await service.findAllAdmin({
        status: ADMIN_POST_STATUS_FILTER.scheduled,
        page: 1,
        limit: 20,
      });
      expect(prisma.post.findMany).toHaveBeenLastCalledWith({
        where: {
          status: PostStatus.published,
          publishedAt: { gt: expect.any(Date) as Date },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
        skip: 0,
      });

      await service.findAllAdmin({
        status: PostStatus.published,
        page: 1,
        limit: 20,
      });
      expect(prisma.post.findMany).toHaveBeenLastCalledWith({
        where: {
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
        skip: 0,
      });
    });
  });

  describe('findBySlugOrId', () => {
    it('looks up oldId first and falls back to id for numeric slug', async () => {
      const modernPost = makePost({ id: 850, oldId: null, slug: 'modern' });
      prisma.post.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(modernPost);

      const result = await service.findBySlugOrId('850');

      expect(result).toEqual(modernPost);
      expect(prisma.post.findFirst).toHaveBeenNthCalledWith(1, {
        where: {
          oldId: 850,
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
        },
      });
      expect(prisma.post.findFirst).toHaveBeenNthCalledWith(2, {
        where: {
          id: 850,
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
        },
      });
    });

    it('looks up by slug for non-numeric identifier', async () => {
      const post = makePost({ slug: 'knyzhkova-vystavka' });
      prisma.post.findFirst.mockResolvedValue(post);

      const result = await service.findBySlugOrId('knyzhkova-vystavka');

      expect(result).toEqual(post);
      expect(prisma.post.findFirst).toHaveBeenCalledWith({
        where: {
          slug: 'knyzhkova-vystavka',
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
        },
      });
    });

    it('throws NotFoundException when post is missing or not published', async () => {
      prisma.post.findFirst.mockResolvedValue(null);

      await expect(service.findBySlugOrId('missing-post')).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );
    });
  });

  describe('update & remove', () => {
    it('updates post metadata and sets publishedAt when publishing draft without date', async () => {
      const draft = makePost({
        id: 12,
        status: PostStatus.draft,
        publishedAt: null,
      });
      const updated = makePost({
        id: 12,
        status: PostStatus.published,
        title: 'Оновлено',
      });
      prisma.post.findUnique.mockResolvedValue(draft);
      prisma.post.update.mockResolvedValue(updated);

      const result = await service.update(12, {
        title: 'Оновлено',
        status: PostStatus.published,
      });

      expect(result).toEqual(updated);
      expect(prisma.post.update).toHaveBeenCalledWith({
        where: { id: 12 },
        data: expect.objectContaining({
          title: 'Оновлено',
          status: PostStatus.published,
          publishedAt: expect.any(Date) as Date,
        }) as Record<string, unknown>,
      });
    });

    it('preserves saved future publishedAt when publishing a scheduled draft without new date', async () => {
      const scheduledDate = new Date('2099-06-01T09:00:00.000Z');
      const draftWithDate = makePost({
        id: 13,
        status: PostStatus.draft,
        publishedAt: scheduledDate,
      });
      prisma.post.findUnique.mockResolvedValue(draftWithDate);
      prisma.post.update.mockResolvedValue({
        ...draftWithDate,
        status: PostStatus.published,
      });

      await service.update(13, { status: PostStatus.published });

      const callArgs = prisma.post.update.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(callArgs.data.status).toBe(PostStatus.published);
      expect(callArgs.data.publishedAt).toBeUndefined();
    });

    it('handles publishedAt: null by resetting to now for published and null for draft', async () => {
      const scheduled = makePost({
        id: 14,
        status: PostStatus.published,
        publishedAt: new Date('2099-06-01T09:00:00.000Z'),
      });
      prisma.post.findUnique.mockResolvedValueOnce(scheduled);
      prisma.post.update.mockResolvedValueOnce(scheduled);

      await service.update(14, { publishedAt: null });
      expect(prisma.post.update).toHaveBeenLastCalledWith({
        where: { id: 14 },
        data: { publishedAt: expect.any(Date) as Date },
      });

      const draft = makePost({
        id: 15,
        status: PostStatus.draft,
        publishedAt: new Date('2099-06-01T09:00:00.000Z'),
      });
      prisma.post.findUnique.mockResolvedValueOnce(draft);
      prisma.post.update.mockResolvedValueOnce({ ...draft, publishedAt: null });

      await service.update(15, { publishedAt: null });
      expect(prisma.post.update).toHaveBeenLastCalledWith({
        where: { id: 15 },
        data: { publishedAt: null },
      });
    });

    it('rejects invalid publishedAt on update', async () => {
      prisma.post.findUnique.mockResolvedValueOnce(makePost({ id: 16 }));
      await expect(
        service.update(16, { publishedAt: 'invalid-date' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('deletes post by id or throws NotFoundException', async () => {
      prisma.post.findUnique.mockResolvedValueOnce(null);
      await expect(service.remove(404)).rejects.toThrow(NotFoundException);

      prisma.post.findUnique.mockResolvedValueOnce(makePost({ id: 7 }));
      prisma.post.delete.mockResolvedValueOnce(makePost({ id: 7 }));

      const res = await service.remove(7);
      expect(res).toEqual({
        message: 'Пост успішно видалено',
        deletedId: 7,
      });
    });
  });

  describe('findOneOld', () => {
    it('should throw NotFoundException if post not found, draft, or scheduled for future', async () => {
      prisma.post.findUnique.mockResolvedValueOnce(null);
      await expect(service.findOneOld(999)).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );

      prisma.post.findUnique.mockResolvedValueOnce(
        makePost({ oldId: 123, status: PostStatus.draft }),
      );
      await expect(service.findOneOld(123)).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );

      prisma.post.findUnique.mockResolvedValueOnce(
        makePost({
          oldId: 124,
          status: PostStatus.published,
          publishedAt: new Date('2099-01-01T00:00:00.000Z'),
        }),
      );
      await expect(service.findOneOld(124)).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );

      prisma.post.findUnique.mockResolvedValueOnce(
        makePost({
          oldId: 125,
          status: PostStatus.published,
          publishedAt: null,
        }),
      );
      await expect(service.findOneOld(125)).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );
    });

    it('should return a published post by oldId', async () => {
      const post = makePost({ oldId: 123, status: PostStatus.published });
      prisma.post.findUnique.mockResolvedValue(post);

      const result = await service.findOneOld(123);

      expect(result).toEqual(post);
      expect(prisma.post.findUnique).toHaveBeenCalledWith({
        where: { oldId: 123 },
      });
    });
  });
});
