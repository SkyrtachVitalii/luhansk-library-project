import { fetchApi } from '@/api/config';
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

export interface UpdateUserPayload {
  firstName?: string;
  lastName?: string;
  patronymic?: string;
  email?: string;
  phone?: string;
  gender?: UserGender;
  role?: UserRole;
  password?: string;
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
   * Оновити дані користувача (для адміна)
   */
  updateUser: (id: number, data: UpdateUserPayload) => {
    return fetchApi<{ message: string; user: IUser }>(`/api/users/${id}`, {
      method: 'PATCH',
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
