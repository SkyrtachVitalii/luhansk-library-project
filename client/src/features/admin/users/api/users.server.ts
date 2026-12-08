import { fetchApi } from '@/api/config';
import { IUser } from '@/types';

export const usersServerApi = {
  /**
   * Отримати всіх користувачів (для Server Components).
   *
   * Бекенд віддає користувачів уже без `passwordHash` — Prisma прибирає його
   * на рівні запиту, тож додаткова фільтрація тут не потрібна.
   */
  getAllUsers: (token: string) => {
    return fetchApi<IUser[]>('/api/users', {
      headers: { Cookie: `token=${token}` },
      cache: 'no-store',
    });
  },

  getUserById: (id: number, token: string) => {
    return fetchApi<IUser>(`/api/users/${id}`, {
      headers: { Cookie: `token=${token}` },
      cache: 'no-store',
    });
  },
};
