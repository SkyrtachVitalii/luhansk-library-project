import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { Post, PostContentFormat, PostStatus, Role } from '@prisma/client';
import { PostsController } from './posts.controller';
import {
  ADMIN_POST_STATUS_FILTER,
  FindAllAdminPostsOptions,
  FindAllPostsOptions,
  PostsService,
} from './posts.service';
import { LinkPreviewResult, LinkPreviewService } from './link-preview.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import type { JwtPayload } from '../auth/auth.types';

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  slug: 'test',
  title: 'Test',
  shortDescription: '',
  content: 'Content',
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

describe('PostsController', () => {
  let controller: PostsController;
  let createMock: jest.Mock<Promise<Post>, [CreatePostDto, JwtPayload?]>;
  let findAllMock: jest.Mock<
    Promise<{
      data: Post[];
      currentPage: number;
      numberOfPages: number;
      totalPosts: number;
    }>,
    [FindAllPostsOptions]
  >;
  let findAllAdminMock: jest.Mock<
    Promise<{
      data: Post[];
      currentPage: number;
      numberOfPages: number;
      totalPosts: number;
    }>,
    [FindAllAdminPostsOptions]
  >;
  let findOneAdminMock: jest.Mock<Promise<Post>, [number]>;
  let findBySlugOrIdMock: jest.Mock<Promise<Post>, [string]>;
  let findOneOldMock: jest.Mock<Promise<Post>, [number]>;
  let updateMock: jest.Mock<Promise<Post>, [number, UpdatePostDto]>;
  let removeMock: jest.Mock<
    Promise<{ message: string; deletedId: number }>,
    [number]
  >;
  let fetchPreviewMock: jest.Mock<Promise<LinkPreviewResult>, [string]>;
  let loggerErrorSpy: jest.SpyInstance;

  beforeEach(async () => {
    createMock = jest.fn<Promise<Post>, [CreatePostDto, JwtPayload?]>();
    findAllMock = jest.fn<
      Promise<{
        data: Post[];
        currentPage: number;
        numberOfPages: number;
        totalPosts: number;
      }>,
      [FindAllPostsOptions]
    >();
    findAllAdminMock = jest.fn<
      Promise<{
        data: Post[];
        currentPage: number;
        numberOfPages: number;
        totalPosts: number;
      }>,
      [FindAllAdminPostsOptions]
    >();
    findOneAdminMock = jest.fn<Promise<Post>, [number]>();
    findBySlugOrIdMock = jest.fn<Promise<Post>, [string]>();
    findOneOldMock = jest.fn<Promise<Post>, [number]>();
    updateMock = jest.fn<Promise<Post>, [number, UpdatePostDto]>();
    removeMock = jest.fn<
      Promise<{ message: string; deletedId: number }>,
      [number]
    >();
    fetchPreviewMock = jest.fn<Promise<LinkPreviewResult>, [string]>();

    loggerErrorSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PostsController],
      providers: [
        {
          provide: PostsService,
          useValue: {
            create: createMock,
            findAll: findAllMock,
            findAllAdmin: findAllAdminMock,
            findOneAdmin: findOneAdminMock,
            findBySlugOrId: findBySlugOrIdMock,
            findOneOld: findOneOldMock,
            update: updateMock,
            remove: removeMock,
          },
        },
        {
          provide: LinkPreviewService,
          useValue: {
            fetchPreview: fetchPreviewMock,
          },
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<PostsController>(PostsController);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
    jest.clearAllMocks();
  });

  describe('createPost', () => {
    it('should create a post and pass current user', async () => {
      const dto: CreatePostDto = {
        title: 'Test',
        content: 'Content',
        category: 'news',
        author: 'Author',
      };
      const actor: JwtPayload = { userId: 3, role: Role.manager };
      const post = makePost();
      createMock.mockResolvedValue(post);

      const result = await controller.createPost(dto, actor);

      expect(result).toEqual(post);
      expect(createMock).toHaveBeenCalledWith(dto, actor);
    });

    it('should wrap unexpected errors in BadRequestException', async () => {
      createMock.mockRejectedValue(new Error('DB write error'));

      await expect(
        controller.createPost({
          title: 'Test',
          content: 'Content',
          category: 'news',
        }),
      ).rejects.toThrow(new BadRequestException('Не вдалося створити пост'));
      expect(loggerErrorSpy).toHaveBeenCalled();
    });
  });

  describe('getAllPosts & getAdminPosts', () => {
    it('should forward public filters to findAll', async () => {
      const response = {
        data: [makePost()],
        currentPage: 1,
        numberOfPages: 1,
        totalPosts: 1,
      };
      findAllMock.mockResolvedValue(response);

      const result = await controller.getAllPosts(
        '1',
        '10',
        'news',
        'uk',
        'виставка',
        'книга',
        'true',
      );

      expect(result).toEqual(response);
      expect(findAllMock).toHaveBeenCalledWith({
        page: 1,
        limit: 10,
        category: 'news',
        lang: 'uk',
        tag: 'виставка',
        search: 'книга',
        homeOnly: true,
      });
    });

    it('should forward admin filters including status', async () => {
      const response = {
        data: [makePost({ status: PostStatus.draft })],
        currentPage: 1,
        numberOfPages: 1,
        totalPosts: 1,
      };
      findAllAdminMock.mockResolvedValue(response);

      const result = await controller.getAdminPosts(
        '1',
        '20',
        undefined,
        'uk',
        undefined,
        undefined,
        'draft',
      );

      expect(result).toEqual(response);
      expect(findAllAdminMock).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        category: undefined,
        lang: 'uk',
        tag: undefined,
        search: undefined,
        status: PostStatus.draft,
      });
    });

    it('should forward scheduled status filter to findAllAdmin', async () => {
      const response = {
        data: [
          makePost({
            status: PostStatus.published,
            publishedAt: new Date('2099-01-01T10:00:00.000Z'),
          }),
        ],
        currentPage: 1,
        numberOfPages: 1,
        totalPosts: 1,
      };
      findAllAdminMock.mockResolvedValue(response);

      const result = await controller.getAdminPosts(
        '1',
        '20',
        undefined,
        undefined,
        undefined,
        undefined,
        ADMIN_POST_STATUS_FILTER.scheduled,
      );

      expect(result).toEqual(response);
      expect(findAllAdminMock).toHaveBeenCalledWith({
        page: 1,
        limit: 20,
        category: undefined,
        lang: undefined,
        tag: undefined,
        search: undefined,
        status: ADMIN_POST_STATUS_FILTER.scheduled,
      });
    });
  });

  describe('getBySlugOrId, updatePost, deletePost, previewLink', () => {
    it('returns post by slug or id and preserves NotFoundException', async () => {
      const post = makePost({ slug: 'test-slug' });
      findBySlugOrIdMock.mockResolvedValueOnce(post);
      expect(await controller.getBySlugOrId('test-slug')).toEqual(post);

      findBySlugOrIdMock.mockRejectedValueOnce(
        new NotFoundException('Пост не знайдено'),
      );
      await expect(controller.getBySlugOrId('missing')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('updates and deletes post by id', async () => {
      const updated = makePost({ title: 'Updated' });
      updateMock.mockResolvedValue(updated);
      expect(await controller.updatePost(1, { title: 'Updated' })).toEqual(
        updated,
      );

      removeMock.mockResolvedValue({
        message: 'Пост успішно видалено',
        deletedId: 1,
      });
      expect(await controller.deletePost(1)).toEqual({
        message: 'Пост успішно видалено',
        deletedId: 1,
      });
    });

    it('calls LinkPreviewService on previewLink', async () => {
      const preview: LinkPreviewResult = {
        url: 'https://example.org',
        title: 'Example',
        description: 'Desc',
        image: '',
        siteName: 'example.org',
      };
      fetchPreviewMock.mockResolvedValue(preview);

      const result = await controller.previewLink({
        url: 'https://example.org',
      });
      expect(result).toEqual(preview);
      expect(fetchPreviewMock).toHaveBeenCalledWith('https://example.org');
    });
  });

  describe('getOneOldPost', () => {
    it('should rethrow NotFoundException without wrapping', async () => {
      findOneOldMock.mockRejectedValue(
        new NotFoundException('Пост не знайдено'),
      );

      await expect(controller.getOneOldPost(404)).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );
    });
  });
});
