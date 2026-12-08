/* eslint-disable @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { Post } from '@prisma/client';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  createMockPrismaService,
  MockPrismaService,
} from '../src/prisma/prisma.mock';
import { setupApp } from '../src/setup-app';

interface PaginatedPostsBody {
  data: Array<
    Omit<Post, 'createdAt' | 'updatedAt'> & {
      createdAt: string;
      updatedAt: string;
    }
  >;
  currentPage: number;
  numberOfPages: number;
  totalPosts: number;
}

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
  author: 'Archive',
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
    it('returns paginated posts with default pagination', async () => {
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

    it('passes page, limit, category, and lang filters to Prisma', async () => {
      mockPrisma.post.count.mockResolvedValue(12);
      mockPrisma.post.findMany.mockResolvedValue([
        makePost({ id: 2, category: 'Events', lang: 'en' }),
      ]);

      const res = await request(app.getHttpServer())
        .get('/api/posts?page=2&limit=5&category=Events&lang=en')
        .expect(200);

      const body = res.body as PaginatedPostsBody;
      expect(body.currentPage).toBe(2);
      expect(body.numberOfPages).toBe(3);
      expect(body.totalPosts).toBe(12);
      expect(mockPrisma.post.findMany).toHaveBeenCalledWith({
        where: { category: 'Events', lang: 'en' },
        orderBy: { createdAt: 'desc' },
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
        where: {},
        orderBy: { createdAt: 'desc' },
        take: 100,
        skip: 0,
      });
    });

    it('returns empty data array when no posts match', async () => {
      mockPrisma.post.count.mockResolvedValue(0);
      mockPrisma.post.findMany.mockResolvedValue([]);

      const res = await request(app.getHttpServer())
        .get('/api/posts?category=Empty')
        .expect(200);

      const body = res.body as PaginatedPostsBody;
      expect(body).toEqual({
        data: [],
        currentPage: 1,
        numberOfPages: 0,
        totalPosts: 0,
      });
    });
  });

  describe('GET /api/posts/old/:id', () => {
    it('returns a post matching oldId', async () => {
      mockPrisma.post.findUnique.mockResolvedValue(makePost({ oldId: 555 }));

      const res = await request(app.getHttpServer())
        .get('/api/posts/old/555')
        .expect(200);

      const body = res.body as { oldId: number; title: string };
      expect(body.oldId).toBe(555);
      expect(body.title).toBe('Test Post');
      expect(mockPrisma.post.findUnique).toHaveBeenCalledWith({
        where: { oldId: 555 },
      });
    });

    it('returns 400 for non-numeric or float id', async () => {
      await request(app.getHttpServer())
        .get('/api/posts/old/abc')
        .expect(400)
        .expect((res) => {
          expect((res.body as { message: string }).message).toBe(
            'Invalid ID format',
          );
        });

      await request(app.getHttpServer())
        .get('/api/posts/old/12.5')
        .expect(400)
        .expect((res) => {
          expect((res.body as { message: string }).message).toBe(
            'Invalid ID format',
          );
        });
    });

    it('returns 404 when post with oldId is not found', () => {
      mockPrisma.post.findUnique.mockResolvedValue(null);

      return request(app.getHttpServer())
        .get('/api/posts/old/9999')
        .expect(404);
    });
  });

  describe('POST /api/posts', () => {
    it('rejects unauthenticated requests with 401', () => {
      return request(app.getHttpServer())
        .post('/api/posts')
        .send({
          title: 'New Library Announcement',
          content: 'Full text',
          category: 'News',
          author: 'Librarian',
        })
        .expect(401);
    });

    it('rejects regular reader role with 403', async () => {
      const token = await sign('user');

      return request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'New Library Announcement',
          content: 'Full text',
          category: 'News',
          author: 'Librarian',
        })
        .expect(403);
    });

    it('validates DTO and returns 400 when required fields are missing', async () => {
      const token = await sign('admin');

      return request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({ title: '' })
        .expect(400);
    });

    it('allows manager and admin to create and return a new post', async () => {
      const token = await sign('manager');
      const created = makePost({ id: 10, title: 'New Library Announcement' });
      mockPrisma.post.create.mockResolvedValue(created);

      const res = await request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'New Library Announcement',
          content: 'Full text',
          category: 'News',
          author: 'Librarian',
          tags: ['news'],
        })
        .expect(201);

      const body = res.body as { id: number; title: string };
      expect(body.id).toBe(10);
      expect(body.title).toBe('New Library Announcement');
    });

    it('returns 400 when database write fails', async () => {
      const token = await sign('admin');
      mockPrisma.post.create.mockRejectedValue(new Error('DB error'));

      return request(app.getHttpServer())
        .post('/api/posts')
        .set('Authorization', `Bearer ${token}`)
        .send({
          title: 'Broken',
          content: 'Text',
          category: 'News',
          author: 'Librarian',
        })
        .expect(400);
    });
  });
});
