import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Post, PostContentFormat, PostStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import type { JwtPayload } from '../auth/auth.types';
import {
  ADMIN_POST_STATUS_FILTER,
  type AdminPostStatusFilter,
  PostCoverConfig,
  STATIC_PAGE_CATEGORIES,
  TiptapDoc,
} from './types/post-content.types';
import { slugifyPostTitle } from './utils/slugify';
import {
  extractPlainTextFromTiptap,
  isSafeUrl,
  resolveCoverImageUrl,
  validateAndNormalizeCoverConfig,
  validateAndNormalizeTiptapDoc,
} from './utils/post-content.validator';

export const DEFAULT_POSTS_LIMIT = 7;
export const MAX_POSTS_LIMIT = 100;

export interface FindAllPostsOptions {
  page?: number;
  limit?: number;
  category?: string;
  lang?: string;
  tag?: string;
  search?: string;
  homeOnly?: boolean;
}

export { ADMIN_POST_STATUS_FILTER, type AdminPostStatusFilter };

export interface FindAllAdminPostsOptions {
  page?: number;
  limit?: number;
  category?: string;
  lang?: string;
  tag?: string;
  search?: string;
  status?: AdminPostStatusFilter;
}

function normalizePagination(page?: number, limit?: number) {
  const normalizedPage =
    typeof page === 'number' && Number.isFinite(page) ? Math.floor(page) : 1;
  const currentPage = normalizedPage >= 1 ? normalizedPage : 1;

  const normalizedLimit =
    typeof limit === 'number' && Number.isFinite(limit)
      ? Math.floor(limit)
      : DEFAULT_POSTS_LIMIT;
  const itemsPerPage =
    normalizedLimit >= 1
      ? Math.min(normalizedLimit, MAX_POSTS_LIMIT)
      : DEFAULT_POSTS_LIMIT;

  return { currentPage, itemsPerPage, skip: (currentPage - 1) * itemsPerPage };
}

function normalizeTags(tags?: string[]): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of tags) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed.slice(0, 64));
    if (result.length >= 20) break;
  }

  return result;
}

@Injectable()
export class PostsService {
  constructor(private readonly prisma: PrismaService) {}

  private async generateUniqueSlug(
    source: string,
    excludeId?: number,
  ): Promise<string> {
    const base = slugifyPostTitle(source);
    let candidate = base;
    let suffix = 2;

    while (suffix <= 50) {
      const existing = await this.prisma.post.findFirst({
        where: {
          slug: candidate,
          ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
        },
        select: { id: true },
      });

      if (!existing) {
        return candidate;
      }

      candidate = `${base.slice(0, 110)}-${suffix}`;
      suffix += 1;
    }

    return `${base.slice(0, 100)}-${Date.now()}`;
  }

  private parsePublishedAt(raw?: string | null): Date | null | undefined {
    if (raw === undefined) return undefined;
    if (raw === null) return null;

    const trimmed = raw.trim();
    if (!trimmed) return null;

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('Невалідна дата публікації');
    }

    return parsed;
  }

  private buildPublicVisibilityFilter(now: Date): Prisma.PostWhereInput {
    return {
      status: PostStatus.published,
      publishedAt: { lte: now },
    };
  }

  private async resolveAuthorName(
    explicitAuthor: string | undefined,
    actor?: JwtPayload,
  ): Promise<string> {
    const trimmed = explicitAuthor?.trim();
    if (trimmed) return trimmed;

    if (actor?.userId) {
      const user = await this.prisma.user.findUnique({
        where: { id: actor.userId },
        select: { firstName: true, lastName: true },
      });
      if (user) {
        const fullName = `${user.firstName} ${user.lastName}`.trim();
        if (fullName) return fullName;
      }
    }

    return 'ЛОУНБ';
  }

  async create(
    createPostDto: CreatePostDto,
    actor?: JwtPayload,
  ): Promise<Post> {
    const contentFormat =
      createPostDto.contentFormat ??
      (createPostDto.contentJson
        ? PostContentFormat.tiptap_json
        : PostContentFormat.legacy_html);

    let normalizedDoc: TiptapDoc | null = null;
    let content = createPostDto.content?.trim() ?? '';
    let shortDescription = createPostDto.shortDescription?.trim() ?? '';

    if (contentFormat === PostContentFormat.tiptap_json) {
      if (!createPostDto.contentJson) {
        throw new BadRequestException(
          'Для формату tiptap_json необхідно передати contentJson',
        );
      }
      normalizedDoc = validateAndNormalizeTiptapDoc(createPostDto.contentJson);
      const extractedText = extractPlainTextFromTiptap(normalizedDoc, 10_000);
      if (!content) {
        content = extractedText || createPostDto.title.trim();
      }
      if (createPostDto.shortDescription === undefined) {
        shortDescription = extractPlainTextFromTiptap(normalizedDoc, 280);
      }
    } else if (!content) {
      throw new BadRequestException('Контент поста не може бути порожнім');
    }

    const coverConfig = createPostDto.coverConfig
      ? validateAndNormalizeCoverConfig(createPostDto.coverConfig)
      : null;
    const imageUrl = resolveCoverImageUrl(coverConfig, createPostDto.imageUrl);
    const author = await this.resolveAuthorName(createPostDto.author, actor);
    const slug = await this.generateUniqueSlug(
      createPostDto.slug?.trim() || createPostDto.title,
    );
    const status = createPostDto.status ?? PostStatus.published;
    const showOnHome =
      createPostDto.showOnHome ??
      !STATIC_PAGE_CATEGORIES.has(createPostDto.category);
    const parsedPublishedAt = this.parsePublishedAt(createPostDto.publishedAt);
    const publishedAt =
      parsedPublishedAt ??
      (status === PostStatus.published ? new Date() : null);

    return this.prisma.post.create({
      data: {
        slug,
        title: createPostDto.title.trim(),
        shortDescription,
        content,
        contentFormat,
        ...(normalizedDoc
          ? { contentJson: normalizedDoc as unknown as Prisma.InputJsonValue }
          : {}),
        imageUrl,
        ...(coverConfig
          ? { coverConfig: coverConfig as unknown as Prisma.InputJsonValue }
          : {}),
        category: createPostDto.category.trim(),
        lang: createPostDto.lang ?? 'uk',
        status,
        showOnHome,
        publishedAt,
        author,
        ...(actor?.userId ? { authorId: actor.userId } : {}),
        tags: normalizeTags(createPostDto.tags),
      },
    });
  }

  private buildWhereFilter(options: {
    category?: string;
    lang?: string;
    tag?: string;
    search?: string;
    publicOnly?: boolean;
    adminStatus?: AdminPostStatusFilter;
    homeOnly?: boolean;
    now?: Date;
  }): Prisma.PostWhereInput {
    const filter: Prisma.PostWhereInput = {};
    const effectiveNow = options.now ?? new Date();

    if (options.publicOnly) {
      filter.status = PostStatus.published;
      filter.publishedAt = { lte: effectiveNow };
    } else if (options.adminStatus === ADMIN_POST_STATUS_FILTER.scheduled) {
      filter.status = PostStatus.published;
      filter.publishedAt = { gt: effectiveNow };
    } else if (options.adminStatus === ADMIN_POST_STATUS_FILTER.published) {
      filter.status = PostStatus.published;
      filter.publishedAt = { lte: effectiveNow };
    } else if (
      options.adminStatus &&
      options.adminStatus !== ADMIN_POST_STATUS_FILTER.all
    ) {
      filter.status = options.adminStatus;
    }

    if (options.category) {
      filter.category = options.category;
    } else if (options.homeOnly) {
      filter.category = { notIn: [...STATIC_PAGE_CATEGORIES] };
    }

    if (options.homeOnly) {
      filter.showOnHome = true;
    }

    if (options.lang) {
      filter.lang = options.lang;
    }

    if (options.tag?.trim()) {
      filter.tags = { has: options.tag.trim() };
    }

    if (options.search?.trim()) {
      const term = options.search.trim();
      filter.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { shortDescription: { contains: term, mode: 'insensitive' } },
      ];
    }

    return filter;
  }

  async findAll(options: FindAllPostsOptions = {}) {
    const { currentPage, itemsPerPage, skip } = normalizePagination(
      options.page,
      options.limit,
    );
    const now = new Date();

    const filter = this.buildWhereFilter({
      category: options.category,
      lang: options.lang,
      tag: options.tag,
      search: options.search,
      publicOnly: true,
      homeOnly: options.homeOnly,
      now,
    });

    const [total, data] = await Promise.all([
      this.prisma.post.count({ where: filter }),
      this.prisma.post.findMany({
        where: filter,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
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

  async findAllAdmin(options: FindAllAdminPostsOptions = {}) {
    const { currentPage, itemsPerPage, skip } = normalizePagination(
      options.page,
      options.limit,
    );
    const now = new Date();

    const filter = this.buildWhereFilter({
      category: options.category,
      lang: options.lang,
      tag: options.tag,
      search: options.search,
      adminStatus: options.status,
      now,
    });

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

  async findOneAdmin(id: number): Promise<Post> {
    const post = await this.prisma.post.findUnique({ where: { id } });
    if (!post) {
      throw new NotFoundException('Пост не знайдено');
    }
    return post;
  }

  async findBySlugOrId(slugOrId: string): Promise<Post> {
    const trimmed = slugOrId.trim();
    if (!trimmed) {
      throw new NotFoundException('Пост не знайдено');
    }

    const visibility = this.buildPublicVisibilityFilter(new Date());

    if (/^\d+$/.test(trimmed)) {
      const numericId = Number(trimmed);
      if (!Number.isSafeInteger(numericId) || numericId <= 0) {
        throw new NotFoundException('Пост не знайдено');
      }

      const byOldId = await this.prisma.post.findFirst({
        where: { oldId: numericId, ...visibility },
      });
      if (byOldId) {
        return byOldId;
      }

      const byId = await this.prisma.post.findFirst({
        where: { id: numericId, ...visibility },
      });
      if (byId) {
        return byId;
      }

      throw new NotFoundException('Пост не знайдено');
    }

    const bySlug = await this.prisma.post.findFirst({
      where: { slug: trimmed, ...visibility },
    });
    if (!bySlug) {
      throw new NotFoundException('Пост не знайдено');
    }

    return bySlug;
  }

  async findOneOld(oldId: number): Promise<Post> {
    const now = new Date();
    const post = await this.prisma.post.findUnique({ where: { oldId } });
    if (
      !post ||
      post.status !== PostStatus.published ||
      !post.publishedAt ||
      post.publishedAt.getTime() > now.getTime()
    ) {
      throw new NotFoundException('Пост не знайдено');
    }
    return post;
  }

  async update(id: number, updatePostDto: UpdatePostDto): Promise<Post> {
    const existing = await this.findOneAdmin(id);

    const nextFormat = updatePostDto.contentFormat ?? existing.contentFormat;
    const data: Prisma.PostUpdateInput = {};

    if (updatePostDto.title !== undefined) {
      const trimmedTitle = updatePostDto.title.trim();
      if (!trimmedTitle) {
        throw new BadRequestException('Заголовок не може бути порожнім');
      }
      data.title = trimmedTitle;
    }

    if (updatePostDto.slug !== undefined) {
      const rawSlug = updatePostDto.slug.trim();
      if (rawSlug) {
        data.slug = await this.generateUniqueSlug(rawSlug, id);
      }
    }

    if (updatePostDto.category !== undefined) {
      data.category = updatePostDto.category.trim();
    }

    if (updatePostDto.lang !== undefined) {
      data.lang = updatePostDto.lang;
    }

    if (updatePostDto.author !== undefined) {
      const trimmedAuthor = updatePostDto.author.trim();
      if (trimmedAuthor) {
        data.author = trimmedAuthor;
      }
    }

    if (updatePostDto.tags !== undefined) {
      data.tags = normalizeTags(updatePostDto.tags);
    }

    if (updatePostDto.showOnHome !== undefined) {
      data.showOnHome = updatePostDto.showOnHome;
    }

    if (nextFormat !== existing.contentFormat) {
      data.contentFormat = nextFormat;
    }

    if (nextFormat === PostContentFormat.tiptap_json) {
      const rawDoc = updatePostDto.contentJson ?? existing.contentJson;
      if (!rawDoc) {
        throw new BadRequestException(
          'Для формату tiptap_json необхідно передати contentJson',
        );
      }
      if (
        updatePostDto.contentJson !== undefined ||
        nextFormat !== existing.contentFormat
      ) {
        const normalizedDoc = validateAndNormalizeTiptapDoc(rawDoc);
        data.contentJson = normalizedDoc as unknown as Prisma.InputJsonValue;
        const plainText = extractPlainTextFromTiptap(normalizedDoc, 10_000);
        data.content =
          updatePostDto.content?.trim() ||
          plainText ||
          updatePostDto.title?.trim() ||
          existing.title;
        if (
          updatePostDto.shortDescription === undefined &&
          !existing.shortDescription
        ) {
          data.shortDescription = extractPlainTextFromTiptap(
            normalizedDoc,
            280,
          );
        }
      } else if (updatePostDto.content !== undefined) {
        data.content = updatePostDto.content.trim();
      }
    } else if (updatePostDto.content !== undefined) {
      const trimmedContent = updatePostDto.content.trim();
      if (!trimmedContent) {
        throw new BadRequestException('Контент поста не може бути порожнім');
      }
      data.content = trimmedContent;
    }

    if (updatePostDto.shortDescription !== undefined) {
      data.shortDescription = updatePostDto.shortDescription.trim();
    }

    if (updatePostDto.coverConfig !== undefined) {
      const normalizedCover = validateAndNormalizeCoverConfig(
        updatePostDto.coverConfig,
      );
      data.coverConfig =
        normalizedCover === null
          ? Prisma.JsonNull
          : (normalizedCover as unknown as Prisma.InputJsonValue);
      data.imageUrl = resolveCoverImageUrl(
        normalizedCover,
        updatePostDto.imageUrl ?? existing.imageUrl,
      );
    } else if (updatePostDto.imageUrl !== undefined) {
      const trimmedUrl = updatePostDto.imageUrl.trim();
      if (trimmedUrl && !isSafeUrl(trimmedUrl, false)) {
        throw new BadRequestException('Невалідний URL зображення');
      }
      data.imageUrl = trimmedUrl;
      if (existing.coverConfig && typeof existing.coverConfig === 'object') {
        const existingCover =
          existing.coverConfig as unknown as PostCoverConfig;
        if (existingCover.mode === 'image') {
          data.coverConfig = {
            ...existingCover,
            imageUrl: trimmedUrl,
          } as unknown as Prisma.InputJsonValue;
        }
      }
    }

    const nextStatus = updatePostDto.status ?? existing.status;
    const parsedPublishedAt = this.parsePublishedAt(updatePostDto.publishedAt);

    if (updatePostDto.status !== undefined) {
      data.status = updatePostDto.status;
    }

    if (parsedPublishedAt !== undefined) {
      data.publishedAt =
        parsedPublishedAt === null
          ? nextStatus === PostStatus.published
            ? new Date()
            : null
          : parsedPublishedAt;
    } else if (nextStatus === PostStatus.published && !existing.publishedAt) {
      data.publishedAt = new Date();
    }

    return this.prisma.post.update({
      where: { id },
      data,
    });
  }

  async remove(id: number): Promise<{ message: string; deletedId: number }> {
    await this.findOneAdmin(id);
    await this.prisma.post.delete({ where: { id } });
    return {
      message: 'Пост успішно видалено',
      deletedId: id,
    };
  }
}
