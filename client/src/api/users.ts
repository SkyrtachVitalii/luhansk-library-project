import { fetchApi } from './config';
import { IUser, UserGender, UserRole } from '@/types';

/** Поля, які приймає POST /api/users. Пароль хешує сервер. */
export interface CreateUserPayload {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  role: UserRole;
  phone: string;
  gender: UserGender;
}

export const usersApi = {
  /**
   * Створити нового користувача (для адміна)
   */
  createUser: (data: CreateUserPayload) => {
    return fetchApi<{ message: string; user: IUser }>('/api/users', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify(data),
    });
  },

  /**
   * Видалити користувача за ID
   */
  deleteUser: (id: number) => {
    return fetchApi<{ message: string }>(`/api/users/${id}`, {
      method: 'DELETE',
      credentials: 'include',
    });
  },
};
