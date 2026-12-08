import { ApiPropertyOptional } from '@nestjs/swagger';
import { Gender, Role } from '@prisma/client';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Олена' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  firstName?: string;

  @ApiPropertyOptional({ example: 'Коваленко' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  lastName?: string;

  @ApiPropertyOptional({ example: 'Петрівна' })
  @IsOptional()
  @IsString()
  patronymic?: string;

  @ApiPropertyOptional({ example: 'updated@library.lg.ua', format: 'email' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '+380501234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: '1995-05-15', format: 'date' })
  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ enum: Gender, enumName: 'Gender' })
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

  @ApiPropertyOptional({ example: 'Культура' })
  @IsOptional()
  @IsString()
  activitiField?: string;

  @ApiPropertyOptional({ example: 'ЛОУНБ' })
  @IsOptional()
  @IsString()
  workplace?: string;

  @ApiPropertyOptional({ example: 'Додаткова інформація' })
  @IsOptional()
  @IsString()
  addictionalInfo?: string;

  @ApiPropertyOptional({ enum: Role, enumName: 'Role' })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({
    example: 'newSecret123',
    minLength: 6,
    description: 'Новий пароль (мінімум 6 символів, не лише пробіли)',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  @Matches(/\S/, { message: 'Password must not be whitespace only' })
  password?: string;
}
