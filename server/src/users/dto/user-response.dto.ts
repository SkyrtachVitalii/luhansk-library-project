import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Gender, Role } from '@prisma/client';

export class SafeUserDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'Олена' })
  firstName!: string;

  @ApiProperty({ example: 'Коваленко' })
  lastName!: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'Петрівна',
  })
  patronymic!: string | null;

  @ApiProperty({ example: 'reader@library.lg.ua', format: 'email' })
  email!: string;

  @ApiProperty({ example: '+380501234567' })
  phone!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    example: '1995-05-15T00:00:00.000Z',
  })
  dateOfBirth!: Date;

  @ApiProperty({ enum: Gender, enumName: 'Gender', example: Gender.Female })
  gender!: Gender;

  @ApiProperty({ example: 'м. Київ, вул. Хрещатик, 1' })
  address!: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Вища' })
  education!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Освіта' })
  activitiField!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'Університет' })
  workplace!: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: null })
  addictionalInfo!: string | null;

  @ApiProperty({ example: true })
  gdprConsent!: boolean;

  @ApiProperty({ enum: Role, enumName: 'Role', example: Role.user })
  role!: Role;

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
}

export class UserMutationResponseDto {
  @ApiProperty({ example: 'Користувача успішно створено' })
  message!: string;

  @ApiProperty({ type: SafeUserDto })
  user!: SafeUserDto;
}

export class DeleteUserResponseDto {
  @ApiProperty({ example: 'User deleted successfully' })
  message!: string;
}
