import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PostResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Анонс книжкової виставки' })
  title!: string;

  @ApiProperty({ example: '' })
  shortDescription!: string;

  @ApiProperty({ example: '<p>Текст новини...</p>' })
  content!: string;

  @ApiProperty({ example: '' })
  imageUrl!: string;

  @ApiProperty({ example: 'News' })
  category!: string;

  @ApiProperty({ example: 'uk' })
  lang!: string;

  @ApiProperty({ example: 0 })
  viewsCount!: number;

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
