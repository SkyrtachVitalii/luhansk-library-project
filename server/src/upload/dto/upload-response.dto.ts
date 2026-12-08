import { ApiProperty } from '@nestjs/swagger';

export class UploadResponseDto {
  @ApiProperty({ example: 'Файл успішно завантажено' })
  message!: string;

  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/cover.png',
  })
  url!: string;

  @ApiProperty({ example: 'luhansk_library_images/cover' })
  public_id!: string;
}
