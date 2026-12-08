import type { MenuItem } from "@/types";

// Масив пунктів меню для сторінки Адміністратора
export const adminMenuItems: MenuItem[] = [
  { name: "Додати пост", href: "/admin/add-post", id: "add-post", prefetch: false },
  { name: "Пости", href: "/admin/all-posts", id: "all-posts", prefetch: false },
  { name: "Медіатека", href: "/admin/media", id: "media", prefetch: false },
  { name: "Календар", href: "/admin/calendar", id: "calendar", prefetch: false },
  { name: "Користувачі", href: "/admin/all-users", id: "all-users", prefetch: false },
];

// Масив пунктів меню для сторінки Менеджера
export const managerMenuItems: MenuItem[] = [
  { name: "Додати пост", href: "/admin/add-post", id: "add-post", prefetch: false },
  { name: "Пости", href: "/admin/all-posts", id: "all-posts", prefetch: false },
  { name: "Медіатека", href: "/admin/media", id: "media", prefetch: false },
  { name: "Календар", href: "/admin/calendar", id: "calendar", prefetch: false },
];
