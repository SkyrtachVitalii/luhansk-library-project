import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MediaResourceType, PostStatus } from '@prisma/client';

export class MediaAssetResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'luhansk_library_images/banner_1' })
  publicId!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/banner_1.jpg',
  })
  url!: string;

  @ApiProperty({ enum: MediaResourceType, example: MediaResourceType.image })
  resourceType!: MediaResourceType;

  @ApiProperty({ example: 'image/jpeg' })
  mimeType!: string;

  @ApiProperty({ example: 'banner_1.jpg' })
  originalName!: string;

  @ApiProperty({ example: 'luhansk_library_images' })
  folder!: string;

  @ApiProperty({ example: 124560 })
  bytes!: number;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 1200 })
  width!: number | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 458 })
  height!: number | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Банер' })
  alt!: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 1 })
  uploadedById!: number | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-12-08T12:00:00.000Z',
  })
  createdAt!: Date;
}

export class PaginatedMediaResponseDto {
  @ApiProperty({ type: [MediaAssetResponseDto] })
  data!: MediaAssetResponseDto[];

  @ApiProperty({ example: 1 })
  currentPage!: number;

  @ApiProperty({ example: 3 })
  numberOfPages!: number;

  @ApiProperty({ example: 54 })
  totalItems!: number;

  @ApiProperty({ type: [String], example: ['luhansk_library_images', 'news'] })
  folders!: string[];
}

export class MediaUsagePostDto {
  @ApiProperty({ example: 12 })
  id!: number;

  @ApiProperty({ example: 'Анонс книжкової виставки' })
  title!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'anons-knyzhkovoyi-vystavky',
  })
  slug!: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: null })
  oldId!: number | null;

  @ApiProperty({ enum: PostStatus, example: PostStatus.published })
  status!: PostStatus;
}

export class MediaUsageResponseDto {
  @ApiProperty({ example: 1 })
  assetId!: number;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/banner_1.jpg',
  })
  url!: string;

  @ApiProperty({ type: [MediaUsagePostDto] })
  usedInPosts!: MediaUsagePostDto[];
}

export class MediaDeleteResponseDto {
  @ApiProperty({ example: 'Файл успішно видалено' })
  message!: string;

  @ApiProperty({ example: 1 })
  deletedId!: number;

  @ApiProperty({ example: 'luhansk_library_images/banner_1' })
  publicId!: string;
}

export class MediaSyncResponseDto {
  @ApiProperty({ example: 'Синхронізацію з Cloudinary завершено' })
  message!: string;

  @ApiProperty({ example: 120 })
  scanned!: number;

  @ApiProperty({ example: 45 })
  created!: number;

  @ApiProperty({ example: 75 })
  updated!: number;
}
