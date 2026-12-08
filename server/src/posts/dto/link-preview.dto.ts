import { ApiProperty } from '@nestjs/swagger';
import { IsUrl, MaxLength } from 'class-validator';

export class LinkPreviewRequestDto {
  @ApiProperty({ example: 'https://library.lg.ua/news' })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  url!: string;
}

export class LinkPreviewResponseDto {
  @ApiProperty({ example: 'https://library.lg.ua/news' })
  url!: string;

  @ApiProperty({ example: 'Новини ЛОУНБ' })
  title!: string;

  @ApiProperty({ example: 'Останні події та анонси бібліотеки' })
  description!: string;

  @ApiProperty({ example: 'https://library.lg.ua/og.jpg' })
  image!: string;

  @ApiProperty({ example: 'library.lg.ua' })
  siteName!: string;
}
