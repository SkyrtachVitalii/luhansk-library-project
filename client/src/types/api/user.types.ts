export type UserRole = "user" | "manager" | "admin";
export type UserGender = "Male" | "Female";

/**
 * Користувач у тому вигляді, в якому його віддає бекенд.
 *
 * `passwordHash` тут свідомо відсутній: Prisma прибирає його ще на рівні
 * запиту (`omit`), тож жодна відповідь API його не містить. Якщо він колись
 * знову з'явиться у клієнтському типі — це ознака регресії на сервері.
 */
export interface IUser {
  id: number;
  firstName: string;
  lastName: string;
  patronymic?: string | null;
  email: string;
  phone: string;
  /** JSON віддає DateTime рядком ISO-8601. */
  dateOfBirth: string;
  gender: UserGender;
  address: string;
  education?: string | null;
  activitiField?: string | null;
  workplace?: string | null;
  addictionalInfo?: string | null;
  gdprConsent: boolean;
  role: UserRole;

  createdAt: string;
  updatedAt: string;
}

/** Вміст JWT, який кладе бекенд у httpOnly-куку. */
export interface SessionPayload {
  userId: number;
  role: UserRole;
  exp?: number;
}

export interface tableUserData {
  id: number;
  email: string;
  name: string; // ПІБ
  role: string;
  createdAt: string;
  updatedAt: string;
}
