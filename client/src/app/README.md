# App Router Structure (`client/src/app`)

Ця папка містить структуру маршрутів, макетів і API Route Handlers на базі **Next.js 16 App Router**.

---

## Структура маршрутизації

### 1. Публічна частина — Route Group `(website)`
Спільний макет `layout.tsx` (Header + Footer) для публічних сторінок:
- `/` — Головна сторінка з останніми публікаціями та сайдбаром.
- `/news`, `/recommends`, `/analitics`, `/nonstopleaning` — Пагіновані списки публікацій (`PostsListPage` з `?page=`).
- `/article/[slug]` — Перегляд архівної або нової статті (`SingleOldPost` + SEO `generateMetadata`).
- `/about`, `/history`, `/contacts`, `/laws`, `/methods`, `/projects`, `/publications`, `/reports`, `/services`, `/trains`, `/lula`, `/luglibs`, `/profcas` — Тематичні сторінки (`ContentPage` із кешованим ISR-контентом).
- `/be-reader` — Сторінка «Стати читачем» із вбудованою формою `RegisterForm`.
- `/calendar`, `/e-catalog` — Заглушки `ComingSoon` до впровадження відповідних модулів (без 404).

### 2. Реєстрація та вхід
- `/register` — Публічна сторінка реєстрації читача (`RegisterForm`).
- `LoginModal` (у `app/layout.tsx` всередині `ThemeProvider`) — модальне вікно входу за хешем `#login`.

### 3. Адмін-панель — Маршрут `admin`
Доступ закритий через `src/proxy.ts` і серверну перевірку `getSession()` в `admin/layout.tsx` (ролі `admin` і `manager`; усередині `proxy.ts` для `manager` також блокуються `/admin/all-users` і `/admin/edit-user`). Весь адмін-функціонал ізольований у `src/features/admin/`:
- `/admin` — Головна сторінка панелі.
- `/admin/all-users` — Керування користувачами (тільки `admin`; `AdminAllUsers` із лінивою модалкою `AddNewUser` через `next/dynamic`).
- `/admin/edit-user/[id]` — Сторінка редагування користувача (`EditUserForm`, тільки `admin`).
- `/admin/all-posts`, `/admin/add-post`, `/admin/calendar` — Сторінки-заглушки `ComingSoon` («У розробці v1.1»).

### 4. First-Party API Route Handlers (`app/api/auth/`)
- `POST /api/auth/login` — Проксує логін на NestJS і встановлює `httpOnly` cookie `token` строком на **48 годин** (синхронізовано з серверним `JWT_EXPIRES_IN`).
- `POST /api/auth/logout` — Очищує cookie `token`.
- `GET /api/auth/me` — Миттєво повертає `{ user: null, isAuthenticated: false }` без запиту на бекенд, якщо куки `token` немає (запобігає холодному старту Neon для анонімних відвідувачів). Якщо кука є — перевіряє її на бекенді й очищує при `401`.

---

## Перевірка сесії в Server Components

```typescript
import { getSession } from "@/api/auth.server";

const session = await getSession();
// Повертає IUser або null
```

---

## Стилі та службові файли
- **`globals.scss`** — CSS-змінні світлої (`:root`) та темної (`.dark`) тем, адаптивний фолбек `--header-height` і `scroll-padding-top` / `scroll-margin-top`, сітка `.layout-grid`, `.content-body`.
- **`layout.tsx`** — Кореневий макет (`Providers`, `ThemeProvider`, `ScrollManager`, `ToTopBtn`, `LoginModal`).
- **`loading.tsx`**, **`not-found.tsx`**, **`(website)/error.tsx`** — Стандартизовані стани завантаження, 404 та межа помилок.
