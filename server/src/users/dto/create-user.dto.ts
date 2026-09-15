import { Role, Gender } from '@prisma/client';

export class CreateUserDto {
  firstName: string;
  lastName: string;
  email: string;
  password?: string; // It's passed from client to hash
  role?: Role;
  phone?: string;
  gender?: Gender;
}
