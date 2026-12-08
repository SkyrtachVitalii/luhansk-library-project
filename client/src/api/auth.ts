import { fetchApi } from './config';
import { IUser, UserGender } from '@/types';

interface LoginData {
  email: string;
  password: string;
}

export interface RegisterData {
  firstName: string;
  lastName: string;
  patronymic?: string;
  email: string;
  password: string;
  phone: string;
  dateOfBirth: string;
  gender: UserGender;
  address: string;
  gdprConsent: boolean;
}

export const authApi = {
  /**
   * Увійти в систему
   */
  login: (data: LoginData) => {
    return fetchApi<{ user: IUser; token?: string }>('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify(data),
    });
  },

  /**
   * Вийти з системи
   */
  logout: () => {
    return fetchApi<void>('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
  },

  /**
   * Перевірити поточного користувача (клієнтський запит)
   */
  me: (signal?: AbortSignal) => {
    return fetchApi<{ user: IUser | null; isAuthenticated?: boolean }>(
      '/api/auth/me',
      {
        credentials: 'include',
        signal,
      },
    );
  },

  /**
   * Реєстрація (створення нового користувача)
   */
  register: (data: RegisterData) => {
    return fetchApi<{ message: string; user: IUser }>('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify(data),
    });
  },
};
