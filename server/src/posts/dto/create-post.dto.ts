import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PostContentFormat, PostStatus } from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import type { PostCoverConfig, TiptapDoc } from '../types/post-content.types';
import { ALLOWED_POST_LANGS } from '../types/post-content.types';

export class CreatePostDto {
  @ApiProperty({ example: 'Анонс книжкової виставки' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  title!: string;

  @ApiPropertyOptional({ example: 'anons-knyzhkovoyi-vystavky' })
  @IsOptional()
  @IsString()
  @MaxLength(140)
  slug?: string;

  @ApiPropertyOptional({
    example: 'Короткий опис для картки поста на головній та в новинах.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  shortDescription?: string;

  @ApiPropertyOptional({
    example: '<p>Запрошуємо на виставку сучасних видань...</p>',
  })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiPropertyOptional({
    enum: PostContentFormat,
    example: PostContentFormat.tiptap_json,
  })
  @IsOptional()
  @IsEnum(PostContentFormat)
  contentFormat?: PostContentFormat;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Структурований документ редактора Tiptap (type: "doc")',
  })
  @IsOptional()
  @IsObject()
  contentJson?: TiptapDoc;

  @ApiPropertyOptional({
    example: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  imageUrl?: string;

  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description: 'Конфігурація банера або слайдера обкладинки поста',
  })
  @IsOptional()
  @IsObject()
  coverConfig?: PostCoverConfig;

  @ApiProperty({ example: 'news' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  category!: string;

  @ApiPropertyOptional({ enum: ALLOWED_POST_LANGS, example: 'uk' })
  @IsOptional()
  @IsIn(ALLOWED_POST_LANGS)
  lang?: 'uk' | 'en';

  @ApiPropertyOptional({ example: 'Пресслужба ЛОУНБ' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  author?: string;

  @ApiPropertyOptional({ type: [String], example: ['новини', 'виставка'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(20)
  tags?: string[];

  @ApiPropertyOptional({ enum: PostStatus, example: PostStatus.published })
  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  showOnHome?: boolean;

  @ApiPropertyOptional({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'Дата та час публікації (ISO-8601 UTC). Майбутня дата створює відкладену публікацію.',
    example: '2026-12-08T12:00:00.000Z',
  })
  @IsOptional()
  @ValidateIf((_, value: unknown) => value !== null)
  @IsDateString()
  publishedAt?: string | null;
}
