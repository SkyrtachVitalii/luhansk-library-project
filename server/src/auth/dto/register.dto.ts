import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Gender } from '@prisma/client';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

/**
 * DTO для публічної реєстрації (POST /api/auth/register).
 * Поле `role` навмисно відсутнє — ValidationPipe({ whitelist: true })
 * відкидає його ще на межі валідації, а AuthService додатково фіксує `Role.user`.
 */
export class RegisterDto {
  @ApiProperty({ example: 'Олена' })
  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @ApiProperty({ example: 'Коваленко' })
  @IsString()
  @IsNotEmpty()
  lastName!: string;

  @ApiPropertyOptional({ example: 'Петрівна' })
  @IsOptional()
  @IsString()
  patronymic?: string;

  @ApiProperty({ example: 'reader@library.lg.ua', format: 'email' })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'secret123',
    minLength: 6,
    description: 'Мінімум 6 символів; не може складатися лише з пробілів',
  })
  @IsString()
  @IsNotEmpty()
  @MinLength(6)
  @Matches(/\S/, { message: 'Password must not be whitespace only' })
  password!: string;

  @ApiPropertyOptional({ example: '+380501234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '1995-05-15', format: 'date' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({
    enum: Gender,
    enumName: 'Gender',
    example: Gender.Female,
  })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({ example: 'м. Київ, вул. Хрещатик, 1' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'Вища' })
  @IsOptional()
  @IsString()
  education?: string;

  @ApiPropertyOptional({ example: 'Освіта' })
  @IsOptional()
  @IsString()
  activitiField?: string;

  @ApiPropertyOptional({ example: 'Університет' })
  @IsOptional()
  @IsString()
  workplace?: string;

  @ApiPropertyOptional({ example: 'Додаткова інформація' })
  @IsOptional()
  @IsString()
  addictionalInfo?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  gdprConsent?: boolean;
}
