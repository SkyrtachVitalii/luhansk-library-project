import type { UserRole } from '../api/user.types';

export interface MenuItem {
  name: string;
  href: string;
  id: string;
  /** Показувати пункт лише авторизованим користувачам. */
  requiresAuth?: boolean;
  /** Якщо задано — показувати пункт лише користувачам із вказаними ролями. */
  allowedRoles?: readonly UserRole[];
  /** Підсвічувати активним також на дочірніх маршрутах (`${href}/*`). */
  matchPrefix?: boolean;
  /** Передається в `next/link` (для `/admin` вимикаємо prefetch). */
  prefetch?: boolean;
}

export interface SocialLink {
  name: string;
  id: string;
  href: string;
  icon: string;
  hoverIcon: string;
}

export interface SocialHelp {
  name: string;
  id: string;
  href: string;
  icon: string;
  hoverIcon: string;
}

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange?: (page: number) => void;
  baseUrl?: string;
  /** Селектор або #id цільового контейнера, до якого скролити з урахуванням хедера. */
  scrollTarget?: string;
  /** Додатковий відступ під sticky-хедером у пікселях (за замовчуванням 20). */
  scrollOffset?: number;
  /** Поведінка анімації скролу при переході по пагінації (за замовчуванням 'smooth'). */
  scrollBehavior?: ScrollBehavior;
  /** Вимкнути автоматичний скрол при зміні сторінки. */
  disableAutoScroll?: boolean;
}
