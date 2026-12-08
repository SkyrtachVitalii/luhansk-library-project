import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, Logger, NotFoundException } from '@nestjs/common';
import { Post } from '@prisma/client';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { CreatePostDto } from './dto/create-post.dto';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  title: 'Test',
  shortDescription: '',
  content: 'Content',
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

describe('PostsController', () => {
  let controller: PostsController;
  let createMock: jest.Mock<Promise<Post>, [CreatePostDto]>;
  let findAllMock: jest.Mock<
    Promise<{
      data: Post[];
      currentPage: number;
      numberOfPages: number;
      totalPosts: number;
    }>,
    [number, number, string | undefined, string | undefined]
  >;
  let findOneOldMock: jest.Mock<Promise<Post>, [number]>;
  let loggerErrorSpy: jest.SpyInstance;

  beforeEach(async () => {
    createMock = jest.fn<Promise<Post>, [CreatePostDto]>();
    findAllMock = jest.fn<
      Promise<{
        data: Post[];
        currentPage: number;
        numberOfPages: number;
        totalPosts: number;
      }>,
      [number, number, string | undefined, string | undefined]
    >();
    findOneOldMock = jest.fn<Promise<Post>, [number]>();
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
            findOneOld: findOneOldMock,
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
    it('should create a post', async () => {
      const dto: CreatePostDto = {
        title: 'Test',
        content: 'Content',
        category: 'News',
        author: 'Author',
      };
      const post = makePost();
      createMock.mockResolvedValue(post);

      const result = await controller.createPost(dto);

      expect(result).toEqual(post);
      expect(createMock).toHaveBeenCalledWith(dto);
    });

    it('should throw BadRequestException when service fails', async () => {
      const dto: CreatePostDto = {
        title: 'Test',
        content: 'Content',
        category: 'News',
        author: 'Author',
      };
      createMock.mockRejectedValue(new Error('DB write error'));

      await expect(controller.createPost(dto)).rejects.toThrow(
        new BadRequestException('Не вдалося створити пост'),
      );
      expect(loggerErrorSpy).toHaveBeenCalled();
    });
  });

  describe('getAllPosts', () => {
    it('should return paginated posts', async () => {
      const response = {
        data: [makePost()],
        currentPage: 1,
        numberOfPages: 1,
        totalPosts: 1,
      };
      findAllMock.mockResolvedValue(response);

      const result = await controller.getAllPosts('1', '10', 'News', 'uk');

      expect(result).toEqual(response);
      expect(findAllMock).toHaveBeenCalledWith(1, 10, 'News', 'uk');
    });

    it('should throw BadRequestException when service fails', async () => {
      findAllMock.mockRejectedValue(new Error('DB read error'));

      await expect(
        controller.getAllPosts('1', '10', 'News', 'uk'),
      ).rejects.toThrow(new BadRequestException('Не вдалося отримати пости'));
      expect(loggerErrorSpy).toHaveBeenCalled();
    });
  });

  describe('getOneOldPost', () => {
    it('should return a post by old id', async () => {
      const post = makePost({ oldId: 123 });
      findOneOldMock.mockResolvedValue(post);

      const result = await controller.getOneOldPost(123);

      expect(result).toEqual(post);
      expect(findOneOldMock).toHaveBeenCalledWith(123);
    });

    it('should rethrow HttpException such as NotFoundException without wrapping', async () => {
      findOneOldMock.mockRejectedValue(
        new NotFoundException('Пост не знайдено'),
      );

      await expect(controller.getOneOldPost(404)).rejects.toThrow(
        new NotFoundException('Пост не знайдено'),
      );
      expect(loggerErrorSpy).toHaveBeenCalled();
    });

    it('should wrap unexpected errors in BadRequestException', async () => {
      findOneOldMock.mockRejectedValue(new Error('DB failure'));

      await expect(controller.getOneOldPost(404)).rejects.toThrow(
        new BadRequestException('Не вдалося отримати пост'),
      );
      expect(loggerErrorSpy).toHaveBeenCalled();
    });
  });
});
