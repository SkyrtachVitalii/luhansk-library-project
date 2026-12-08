import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role, Gender } from '@prisma/client';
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

export class CreateUserDto {
  @ApiProperty({ example: 'Ada' })
  @IsString()
  @IsNotEmpty()
  firstName!: string;

  @ApiProperty({ example: 'Lovelace' })
  @IsString()
  @IsNotEmpty()
  lastName!: string;

  @ApiPropertyOptional({ example: 'Augusta' })
  @IsOptional()
  @IsString()
  patronymic?: string;

  @ApiProperty({ example: 'manager@library.lg.ua', format: 'email' })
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

  @ApiPropertyOptional({ enum: Role, enumName: 'Role', default: Role.user })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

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
    default: Gender.Male,
  })
  @IsOptional()
  @IsEnum(Gender)
  gender?: Gender;

  @ApiPropertyOptional({ example: 'м. Київ' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ example: 'Вища' })
  @IsOptional()
  @IsString()
  education?: string;

  @ApiPropertyOptional({ example: 'Бібліотечна справа' })
  @IsOptional()
  @IsString()
  activitiField?: string;

  @ApiPropertyOptional({ example: 'ЛОУНБ' })
  @IsOptional()
  @IsString()
  workplace?: string;

  @ApiPropertyOptional({ example: 'Примітки' })
  @IsOptional()
  @IsString()
  addictionalInfo?: string;

  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  gdprConsent?: boolean;
}
