import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MediaAsset,
  MediaResourceType,
  PostContentFormat,
  PostStatus,
  Prisma,
} from '@prisma/client';
import path from 'node:path';
import { PrismaService } from '../prisma/prisma.service';
import {
  CloudinaryAdminResource,
  UploadService,
} from '../upload/upload.service';
import {
  decodeOriginalFilename,
  DEFAULT_UPLOAD_FOLDER,
} from '../upload/upload.controller';

export const DEFAULT_MEDIA_LIMIT = 24;
export const MAX_MEDIA_LIMIT = 100;
const MAX_SYNC_PAGES_PER_TYPE = 15;

export type MediaFilterType = 'all' | 'image' | 'pdf' | 'file';

export interface FindAllMediaOptions {
  page?: number;
  limit?: number;
  type?: MediaFilterType;
  folder?: string;
  search?: string;
}

export interface MediaUsagePost {
  id: number;
  title: string;
  slug: string | null;
  oldId: number | null;
  status: PostStatus;
}

const FOLDER_REGEX = /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/;

const FORMAT_MIME_MAP: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  txt: 'text/plain',
  csv: 'text/csv',
  zip: 'application/zip',
};

function sanitizeFolder(rawFolder?: string): string {
  const trimmed = rawFolder?.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed) return DEFAULT_UPLOAD_FOLDER;
  if (trimmed.length > 80 || !FOLDER_REGEX.test(trimmed)) {
    throw new BadRequestException(
      'Невалідна назва папки (дозволені лише латинські літери, цифри, -, _ та /)',
    );
  }
  return trimmed;
}

function inferMimeType(resource: CloudinaryAdminResource): string {
  const format = resource.format?.toLowerCase();
  if (format && FORMAT_MIME_MAP[format]) {
    return FORMAT_MIME_MAP[format];
  }
  const ext = path.extname(resource.public_id).replace('.', '').toLowerCase();
  if (ext && FORMAT_MIME_MAP[ext]) {
    return FORMAT_MIME_MAP[ext];
  }
  return resource.resource_type === 'image'
    ? 'image/jpeg'
    : 'application/octet-stream';
}

function inferFolder(resource: CloudinaryAdminResource): string {
  if (resource.asset_folder?.trim()) {
    return resource.asset_folder.trim();
  }
  const lastSlash = resource.public_id.lastIndexOf('/');
  if (lastSlash > 0) {
    return resource.public_id.slice(0, lastSlash);
  }
  return DEFAULT_UPLOAD_FOLDER;
}

function inferOriginalName(resource: CloudinaryAdminResource): string {
  const base = path.posix.basename(resource.public_id);
  if (
    resource.format &&
    !base.toLowerCase().endsWith(`.${resource.format.toLowerCase()}`)
  ) {
    return `${base}.${resource.format}`;
  }
  return base || 'file';
}

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly uploadService: UploadService,
  ) {}

  async findAll(options: FindAllMediaOptions = {}) {
    const normalizedPage =
      typeof options.page === 'number' && Number.isFinite(options.page)
        ? Math.floor(options.page)
        : 1;
    const currentPage = normalizedPage >= 1 ? normalizedPage : 1;

    const normalizedLimit =
      typeof options.limit === 'number' && Number.isFinite(options.limit)
        ? Math.floor(options.limit)
        : DEFAULT_MEDIA_LIMIT;
    const itemsPerPage =
      normalizedLimit >= 1
        ? Math.min(normalizedLimit, MAX_MEDIA_LIMIT)
        : DEFAULT_MEDIA_LIMIT;

    const where: Prisma.MediaAssetWhereInput = {};

    if (options.type === 'image') {
      where.resourceType = MediaResourceType.image;
    } else if (options.type === 'pdf') {
      where.mimeType = 'application/pdf';
    } else if (options.type === 'file') {
      where.resourceType = MediaResourceType.raw;
    }

    if (options.folder?.trim()) {
      where.folder = options.folder.trim();
    }

    if (options.search?.trim()) {
      const term = options.search.trim();
      where.OR = [
        { originalName: { contains: term, mode: 'insensitive' } },
        { publicId: { contains: term, mode: 'insensitive' } },
        { alt: { contains: term, mode: 'insensitive' } },
      ];
    }

    const skip = (currentPage - 1) * itemsPerPage;

    const [totalItems, data, folderRows] = await Promise.all([
      this.prisma.mediaAsset.count({ where }),
      this.prisma.mediaAsset.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: itemsPerPage,
        skip,
      }),
      this.prisma.mediaAsset.findMany({
        distinct: ['folder'],
        select: { folder: true },
        orderBy: { folder: 'asc' },
      }),
    ]);

    return {
      data,
      currentPage,
      numberOfPages: Math.ceil(totalItems / itemsPerPage),
      totalItems,
      folders: folderRows.map((row) => row.folder),
    };
  }

  async upload(
    file: Express.Multer.File,
    options: { folder?: string; alt?: string; userId?: number } = {},
  ): Promise<MediaAsset> {
    if (!file) {
      throw new BadRequestException('Немає файлу для завантаження');
    }

    const folder = sanitizeFolder(options.folder);
    const result = await this.uploadService.uploadFile(file, folder);
    const isImage = file.mimetype.startsWith('image/');
    const resourceType: MediaResourceType = isImage
      ? MediaResourceType.image
      : MediaResourceType.raw;
    const originalName = decodeOriginalFilename(file.originalname);
    const alt = options.alt?.trim().slice(0, 300) || null;

    return this.prisma.mediaAsset.upsert({
      where: { publicId: result.public_id },
      create: {
        publicId: result.public_id,
        url: result.secure_url,
        resourceType,
        mimeType: file.mimetype,
        originalName,
        folder,
        bytes: result.bytes ?? file.size ?? 0,
        width: result.width ?? null,
        height: result.height ?? null,
        alt,
        uploadedById: options.userId ?? null,
      },
      update: {
        url: result.secure_url,
        resourceType,
        mimeType: file.mimetype,
        originalName,
        folder,
        bytes: result.bytes ?? file.size ?? 0,
        width: result.width ?? null,
        height: result.height ?? null,
        ...(alt !== null ? { alt } : {}),
      },
    });
  }

  async findUsage(id: number): Promise<{
    assetId: number;
    url: string;
    usedInPosts: MediaUsagePost[];
  }> {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      throw new NotFoundException('Медіафайл не знайдено');
    }

    const [directMatches, jsonPosts] = await Promise.all([
      this.prisma.post.findMany({
        where: {
          OR: [
            { imageUrl: asset.url },
            { content: { contains: asset.url } },
            { shortDescription: { contains: asset.url } },
          ],
        },
        select: {
          id: true,
          title: true,
          slug: true,
          oldId: true,
          status: true,
        },
        take: 50,
      }),
      this.prisma.post.findMany({
        where: {
          OR: [
            { contentFormat: PostContentFormat.tiptap_json },
            { coverConfig: { not: Prisma.DbNull } },
          ],
        },
        select: {
          id: true,
          title: true,
          slug: true,
          oldId: true,
          status: true,
          contentJson: true,
          coverConfig: true,
        },
        take: 500,
      }),
    ]);

    const byId = new Map<number, MediaUsagePost>();
    for (const post of directMatches) {
      byId.set(post.id, post);
    }

    for (const post of jsonPosts) {
      if (byId.has(post.id)) continue;
      const contentStr = post.contentJson
        ? JSON.stringify(post.contentJson)
        : '';
      const coverStr = post.coverConfig ? JSON.stringify(post.coverConfig) : '';
      if (contentStr.includes(asset.url) || coverStr.includes(asset.url)) {
        byId.set(post.id, {
          id: post.id,
          title: post.title,
          slug: post.slug,
          oldId: post.oldId,
          status: post.status,
        });
      }
    }

    return {
      assetId: asset.id,
      url: asset.url,
      usedInPosts: [...byId.values()],
    };
  }

  async remove(
    id: number,
    force = false,
  ): Promise<{ message: string; deletedId: number; publicId: string }> {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      throw new NotFoundException('Медіафайл не знайдено');
    }

    if (!force) {
      const { usedInPosts } = await this.findUsage(id);
      if (usedInPosts.length > 0) {
        throw new ConflictException({
          message:
            'Файл використовується в публікаціях. Підтвердіть примусове видалення.',
          usedInPosts,
        });
      }
    }

    await this.uploadService.deleteFile(asset.publicId, asset.resourceType);
    await this.prisma.mediaAsset.delete({ where: { id } });

    return {
      message: 'Файл успішно видалено',
      deletedId: id,
      publicId: asset.publicId,
    };
  }

  async syncFromCloudinary(prefix?: string): Promise<{
    message: string;
    scanned: number;
    created: number;
    updated: number;
  }> {
    const normalizedPrefix = prefix?.trim() || undefined;
    const UPDATE_CHUNK_SIZE = 10;
    let scanned = 0;
    let created = 0;
    let updated = 0;

    for (const resourceType of ['image', 'raw'] as const) {
      let nextCursor: string | undefined;

      for (let page = 0; page < MAX_SYNC_PAGES_PER_TYPE; page += 1) {
        const res = await this.uploadService.listResources(resourceType, {
          prefix: normalizedPrefix,
          nextCursor,
          maxResults: 500,
        });

        const validItems = res.resources.filter(
          (item) => Boolean(item.public_id) && Boolean(item.secure_url),
        );

        if (validItems.length > 0) {
          const existingRows = await this.prisma.mediaAsset.findMany({
            where: { publicId: { in: validItems.map((i) => i.public_id) } },
            select: { publicId: true },
          });
          const existingSet = new Set(existingRows.map((row) => row.publicId));
          const seen = new Set<string>();

          const toCreate: Prisma.MediaAssetCreateManyInput[] = [];
          const toUpdate: Array<{
            publicId: string;
            data: Prisma.MediaAssetUpdateInput;
          }> = [];

          const mappedType =
            resourceType === 'image'
              ? MediaResourceType.image
              : MediaResourceType.raw;

          for (const item of validItems) {
            if (seen.has(item.public_id)) continue;
            seen.add(item.public_id);
            scanned += 1;

            const mimeType = inferMimeType(item);
            const folder = inferFolder(item);
            const originalName = inferOriginalName(item);

            if (existingSet.has(item.public_id)) {
              toUpdate.push({
                publicId: item.public_id,
                data: {
                  url: item.secure_url,
                  resourceType: mappedType,
                  mimeType,
                  folder,
                  bytes: item.bytes ?? 0,
                  width: item.width ?? null,
                  height: item.height ?? null,
                },
              });
            } else {
              toCreate.push({
                publicId: item.public_id,
                url: item.secure_url,
                resourceType: mappedType,
                mimeType,
                originalName,
                folder,
                bytes: item.bytes ?? 0,
                width: item.width ?? null,
                height: item.height ?? null,
                createdAt: item.created_at
                  ? new Date(item.created_at)
                  : new Date(),
              });
            }
          }

          if (toCreate.length > 0) {
            const result = await this.prisma.mediaAsset.createMany({
              data: toCreate,
              skipDuplicates: true,
            });
            created += result.count;
          }

          for (let i = 0; i < toUpdate.length; i += UPDATE_CHUNK_SIZE) {
            const chunk = toUpdate.slice(i, i + UPDATE_CHUNK_SIZE);
            await Promise.all(
              chunk.map((entry) =>
                this.prisma.mediaAsset.update({
                  where: { publicId: entry.publicId },
                  data: entry.data,
                }),
              ),
            );
            updated += chunk.length;
          }
        }

        if (!res.next_cursor) {
          break;
        }
        nextCursor = res.next_cursor;
      }
    }

    return {
      message: 'Синхронізацію з Cloudinary завершено',
      scanned,
      created,
      updated,
    };
  }
}
