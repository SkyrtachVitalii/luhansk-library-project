import { ApiProperty } from '@nestjs/swagger';
import { SafeUserDto } from '../../users/dto/user-response.dto';

export class RegisterResponseDto {
  @ApiProperty({ example: 'User registered successfully' })
  message!: string;

  @ApiProperty({ type: SafeUserDto })
  user!: SafeUserDto;
}

export class LoginResponseDto {
  @ApiProperty({ example: 'Logged in successfully' })
  message!: string;

  @ApiProperty({ type: SafeUserDto })
  user!: SafeUserDto;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  token!: string;
}

export class LogoutResponseDto {
  @ApiProperty({ example: 'Logged out successfully' })
  message!: string;
}

export class AuthMeResponseDto {
  @ApiProperty({ type: SafeUserDto, nullable: true })
  user!: SafeUserDto | null;

  @ApiProperty({ example: true })
  isAuthenticated!: boolean;
}
