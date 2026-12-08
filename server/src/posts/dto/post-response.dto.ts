import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PostContentFormat, PostStatus } from '@prisma/client';

export class PostResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'anons-knyzhkovoyi-vystavky',
  })
  slug!: string | null;

  @ApiProperty({ example: 'Анонс книжкової виставки' })
  title!: string;

  @ApiProperty({ example: '' })
  shortDescription!: string;

  @ApiProperty({ example: '<p>Текст новини...</p>' })
  content!: string;

  @ApiProperty({
    enum: PostContentFormat,
    example: PostContentFormat.legacy_html,
  })
  contentFormat!: PostContentFormat;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: null,
  })
  contentJson!: Record<string, unknown> | null;

  @ApiProperty({ example: '' })
  imageUrl!: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: null,
  })
  coverConfig!: Record<string, unknown> | null;

  @ApiProperty({ example: 'news' })
  category!: string;

  @ApiProperty({ example: 'uk' })
  lang!: string;

  @ApiProperty({ enum: PostStatus, example: PostStatus.published })
  status!: PostStatus;

  @ApiProperty({ example: true })
  showOnHome!: boolean;

  @ApiProperty({ example: 0 })
  viewsCount!: number;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    example: '2026-01-01T00:00:00.000Z',
  })
  publishedAt!: Date | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-01-01T00:00:00.000Z',
  })
  createdAt!: Date;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '2026-01-01T00:00:00.000Z',
  })
  updatedAt!: Date;

  @ApiProperty({ example: 'Archive' })
  author!: string;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 1 })
  authorId!: number | null;

  @ApiProperty({ type: [String], example: ['news'] })
  tags!: string[];

  @ApiPropertyOptional({ type: Number, nullable: true, example: 123 })
  oldId!: number | null;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    example: null,
  })
  originalData!: Record<string, unknown> | null;
}

export class PaginatedPostsResponseDto {
  @ApiProperty({ type: [PostResponseDto] })
  data!: PostResponseDto[];

  @ApiProperty({ example: 1 })
  currentPage!: number;

  @ApiProperty({ example: 5 })
  numberOfPages!: number;

  @ApiProperty({ example: 35 })
  totalPosts!: number;
}

export class DeletePostResponseDto {
  @ApiProperty({ example: 'Пост успішно видалено' })
  message!: string;

  @ApiProperty({ example: 1 })
  deletedId!: number;
}
