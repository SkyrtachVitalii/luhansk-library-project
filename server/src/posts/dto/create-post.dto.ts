import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreatePostDto {
  @ApiProperty({ example: 'Анонс книжкової виставки' })
  @IsString()
  @IsNotEmpty()
  title!: string;

  @ApiProperty({ example: '<p>Запрошуємо на виставку сучасних видань...</p>' })
  @IsString()
  @IsNotEmpty()
  content!: string;

  @ApiProperty({ example: 'News' })
  @IsString()
  @IsNotEmpty()
  category!: string;

  @ApiProperty({ example: 'Пресслужба ЛОУНБ' })
  @IsString()
  @IsNotEmpty()
  author!: string;

  @ApiPropertyOptional({ type: [String], example: ['новини', 'виставка'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
