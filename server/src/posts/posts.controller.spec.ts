/* eslint-disable @typescript-eslint/unbound-method, @typescript-eslint/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';
import { AuthGuard } from '../auth/guards/auth.guard';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';

describe('PostsController', () => {
  let controller: PostsController;
  let postsService: jest.Mocked<PostsService>;

  beforeEach(async () => {
    const mockPostsService = {
      create: jest.fn(),
      findAll: jest.fn(),
      findOneOld: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [PostsController],
      providers: [
        { provide: PostsService, useValue: mockPostsService },
        { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
        { provide: PrismaService, useValue: {} },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .overrideGuard(AdminGuard)
      .useValue({ canActivate: jest.fn().mockReturnValue(true) })
      .compile();

    controller = module.get<PostsController>(PostsController);
    postsService = module.get(PostsService);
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
      };
      postsService.create.mockResolvedValue({ id: 1, ...dto } as any);

      const result = await controller.createPost(dto);
      expect(result).toEqual({ id: 1, ...dto });
      expect(postsService.create).toHaveBeenCalledWith(dto);
    });
  });

  describe('getAllPosts', () => {
    it('should return paginated posts', async () => {
      const response = {
        data: [],
        currentPage: 1,
        numberOfPages: 1,
        totalPosts: 0,
      };
      postsService.findAll.mockResolvedValue(response);

      const result = await controller.getAllPosts('1', '10', 'News', 'uk');
      expect(result).toEqual(response);
      expect(postsService.findAll).toHaveBeenCalledWith(1, 10, 'News', 'uk');
    });
  });

  describe('getPostByOldId', () => {
    it('should return a post by old id', async () => {
      const post = { id: 1, oldId: 123, title: 'Test' };
      postsService.findOneOld.mockResolvedValue(post as any);

      const result = await controller.getOneOldPost('123');
      expect(result).toEqual(post);
      expect(postsService.findOneOld).toHaveBeenCalledWith(123);
    });
  });
});
