/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { Post, PostContentFormat, PostStatus } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../src/prisma/prisma.mock';
import { setupApp } from '../src/setup-app';
import { ADMIN_POST_STATUS_FILTER } from '../src/posts/types/post-content.types';

interface PaginatedPostsBody {
  data: Array<
    Omit<Post, 'createdAt' | 'updatedAt' | 'publishedAt'> & {
      createdAt: string;
      updatedAt: string;
      publishedAt: string | null;
    }
  >;
  currentPage: number;
  numberOfPages: number;
  totalPosts: number;
}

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
  author: 'Archive',
  authorId: null,
  tags: ['news'],
  oldId: 123,
  originalData: null,
  ...overrides,
});

describe('PostsController (e2e)', () => {
  let app: INestApplication<App>;
  let jwtService: JwtService;
  let mockPrisma: MockPrismaService;
  let loggerErrorSpy: jest.SpyInstance;

  const sign = (role: 'user' | 'manager' | 'admin') =>
    jwtService.signAsync({ userId: 1, role });

  beforeEach(async () => {
    mockPrisma = createMockPrismaService();
    mockPrisma.post.findFirst.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue(null);
    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(mockPrisma)
      .compile();

    app = moduleFixture.createNestApplication();
    setupApp(app);
    await app.init();
    jwtService = app.get(JwtService);
  });

  afterEach(async () => {
    loggerErrorSpy.mockRestore();
    await app.close();
    jest.clearAllMocks();
  });

  describe('GET /api/posts', () => {
    it('returns paginated published posts with default pagination', async () => {
      mockPrisma.post.count.mockResolvedValue(1);
      mockPrisma.post.findMany.mockResolvedValue([makePost()]);

      const res = await request(app.getHttpServer())
        .get('/api/posts')
        .expect(200);

      const body = res.body as PaginatedPostsBody;
      expect(Array.isArray(body.data)).toBe(true);
      expect(body.data).toHaveLength(1);
      expect(body.data[0].title).toBe('Test Post');
      expect(body.currentPage).toBe(1);
      expect(body.numberOfPages).toBe(1);
      expect(body.totalPosts).toBe(1);
    });

    it('passes page, limit, category, lang, and published status filters to Prisma', async () => {
      mockPrisma.post.count.mockResolvedValue(12);
      mockPrisma.post.findMany.mockResolvedValue([
        makePost({ id: 2, category: 'news', lang: 'en' }),
      ]);

      const res = await request(app.getHttpServer())
        .get('/api/posts?page=2&limit=5&category=news&lang=en')
        .expect(200);

      const body = res.body as PaginatedPostsBody;
      expect(body.currentPage).toBe(2);
      expect(body.numberOfPages).toBe(3);
      expect(body.totalPosts).toBe(12);
      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: {
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
          category: 'news',
          lang: 'en',
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: 5,
        skip: 5,
      });
    });

    it('clamps negative page and caps excessive limit at 100', async () => {
      mockPrisma.post.count.mockResolvedValue(250);
      mockPrisma.post.findMany.mockResolvedValue([]);

      const res = await request(app.getHttpServer())
        .get('/api/posts?page=-5&limit=99999')
        .expect(200);

      const body = res.body as PaginatedPostsBody;
      expect(body.currentPage).toBe(1);
      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: {
          status: PostStatus.published,
          publishedAt: { lte: expect.any(Date) as Date },
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: 100,
        skip: 0,
      });
    });
  });

  describe('GET /api/posts/by-slug/:slugOrId & /api/posts/old/:id', () => {
    it('returns published post by slug', async () => {
      mockPrisma.post.findFirst.mockResolvedValue(
        makePost({ id: 50, oldId: null, slug: 'library-day' }),
      );

      const res = await request(app.getHttpServer())
        .get('/api/posts/by-slug/library-day')
        .expect(200);

      expect((res.body as { slug: string }).slug).toBe('library-day');
    });

    it('returns a post matching oldId', async () => {
      mockPrisma.post.findUnique.mockResolvedValue(makePost({ oldId: 555 }));

      const res = await request(app.getHttpServer())
        .get('/api/posts/old/555')
        .expect(200);

      const body = res.body as { oldId: number; title: string };
      expect(body.oldId).toBe(555);
    });

    it('returns 400 for non-numeric old id', async () => {
      await request(app.getHttpServer()).get('/api/posts/old/abc').expect(400);
    });

    it('returns 404 when post is not found', () => {
      mockPrisma.post.findUnique.mockResolvedValue(null);
      return request(app.getHttpServer())
        .get('/api/posts/old/9999')
        .expect(404);
    });
  });

  describe('POST /api/posts, PATCH /api/posts/:id, DELETE /api/posts/:id, GET /api/posts/admin', () => {
    it('rejects unauthenticated requests with 401 and reader role with 403', async () => {
      await request(app.getHttpServer())
        .post('/api/posts')
        .send({ title: 'Test', content: 'Text', category: 'news' })
        .expect(401);

      const userToken = await sign('user');
      await request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ title: 'Test', content: 'Text', category: 'news' })
        .expect(403);

      await request(app.getHttpServer())
        .get('/api/posts/admin')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);

      await request(app.getHttpServer())
        .delete('/api/posts/1')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(403);
    });

    it('allows manager to create tiptap_json post, edit, list drafts in admin, and delete', async () => {
      const token = await sign('manager');
      const created = makePost({
        id: 10,
        slug: 'nova-novyna',
        title: 'Нова новина',
        contentFormat: PostContentFormat.tiptap_json,
        contentJson: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Текст блоку' }],
            },
          ],
        },
        status: PostStatus.draft,
      });
      mockPrisma.post.create.mockResolvedValue(created);

      const createRes = await request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Нова новина',
          category: 'news',
          contentFormat: 'tiptap_json',
          status: 'draft',
          contentJson: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Текст блоку' }],
              },
            ],
          },
          tags: ['новини'],
        })
        .expect(201);

      expect((createRes.body as { slug: string }).slug).toBe('nova-novyna');

      mockPrisma.post.count.mockResolvedValue(1);
      mockPrisma.post.findMany.mockResolvedValue([created]);
      await request(app.getHttpServer())
        .get('/api/posts/admin?status=draft')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      mockPrisma.post.findUnique.mockResolvedValue(created);
      mockPrisma.post.update.mockResolvedValue({
        ...created,
        status: PostStatus.published,
      });
      const patchRes = await request(app.getHttpServer())
        .patch('/api/posts/10')
        .set('Authorization', `Bearer ${token}`)
        .send({ status: 'published' })
        .expect(200);
      expect((patchRes.body as { status: string }).status).toBe('published');

      mockPrisma.post.findUnique.mockResolvedValue(created);
      mockPrisma.post.delete.mockResolvedValue(created);
      await request(app.getHttpServer())
        .delete('/api/posts/10')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);
    });

    it('supports scheduled future publishedAt, status=scheduled admin filter, and resetting publishedAt to null', async () => {
      const token = await sign('admin');
      const futureIso = '2099-06-01T12:00:00.000Z';
      const scheduledPost = makePost({
        id: 22,
        slug: 'scheduled-event',
        title: 'Запланована подія',
        status: PostStatus.published,
        publishedAt: new Date(futureIso),
      });
      mockPrisma.post.create.mockResolvedValue(scheduledPost);

      const createRes = await request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Запланована подія',
          content: '<p>Опис події</p>',
          category: 'news',
          status: 'published',
          publishedAt: futureIso,
        })
        .expect(201);

      expect((createRes.body as { publishedAt: string }).publishedAt).toBe(
        futureIso,
      );

      mockPrisma.post.count.mockResolvedValue(1);
      mockPrisma.post.findMany.mockResolvedValue([scheduledPost]);
      await request(app.getHttpServer())
        .get(`/api/posts/admin?status=${ADMIN_POST_STATUS_FILTER.scheduled}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(mockPrisma.post.findMany).toHaveBeenLastCalledWith({
        where: {
          status: PostStatus.published,
          publishedAt: { gt: expect.any(Date) as Date },
        },
        orderBy: { createdAt: 'desc' },
        take: 7,
        skip: 0,
      });

      mockPrisma.post.findUnique.mockResolvedValue(scheduledPost);
      mockPrisma.post.update.mockResolvedValue({
        ...scheduledPost,
        publishedAt: new Date(),
      });
      await request(app.getHttpServer())
        .patch('/api/posts/22')
        .set('Authorization', `Bearer ${token}`)
        .send({ publishedAt: null })
        .expect(200);

      await request(app.getHttpServer())
        .patch('/api/posts/22')
        .set('Authorization', `Bearer ${token}`)
        .send({ publishedAt: 'not-a-date' })
        .expect(400);
    });

    it('rejects unsafe javascript: URLs inside contentJson with 400', async () => {
      const token = await sign('admin');

      await request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'XSS test',
          category: 'news',
          contentFormat: 'tiptap_json',
          contentJson: {
            type: 'doc',
            content: [
              {
                type: 'paragraph',
                content: [
                  {
                    type: 'text',
                    text: 'Click',
                    marks: [
                      { type: 'link', attrs: { href: 'javascript:alert(1)' } },
                    ],
                  },
                ],
              },
            ],
          },
        })
        .expect(400);
    });
  });
});
