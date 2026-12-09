# App Router Structure (`client/src/app`)

Ця папка містить структуру маршрутів, макетів і API Route Handlers на базі **Next.js 16 App Router**.

---

## Структура маршрутизації

### 1. Публічна частина — Route Group `(website)`
Спільний макет `layout.tsx` (Header + Footer) для публічних сторінок:
- `/` — Головна сторінка з останніми публікаціями та сайдбаром.
- `/news`, `/recommends`, `/analitics`, `/nonstopleaning` — Пагіновані списки публікацій (`PostsListPage` з `?page=`).
- `/article/[slug]` — Перегляд архівної або нової статті (`SinglePost` + SEO `generateMetadata` через `/api/posts/by-slug/:slugOrId`).
- `/tag/[tag]` — Пагінований перегляд публікацій за тегом (`PostList` + `Pagination` + `Sidebar`).
- `/about`, `/history`, `/contacts`, `/laws`, `/methods`, `/projects`, `/publications`, `/reports`, `/services`, `/trains`, `/lula`, `/luglibs`, `/profcas` — Тематичні сторінки (`ContentPage` із кешованим ISR-контентом).
- `/be-reader` — Сторінка «Стати читачем» із вбудованою формою `RegisterForm`.
- `/e-catalog` — Повноцінний електронний каталог із боковим меню (`eCatalogSidebarMenu` в `e-catalog/layout.tsx`), формою пошуку на `react-hook-form` + `zod`, вкладкою «Відібране», «Правилами пошуку» та інтеграцією з `/api/catalog/*` (`features/catalog/`). Підсторінки `/e-catalog/periodicals`, `/e-catalog/new-arrivals`, `/e-catalog/pcz`, `/e-catalog/ask` — заглушки `ComingSoon`.
- `/calendar` — Заглушка `ComingSoon` до впровадження відповідного модуля (без 404).

### 2. Реєстрація та вхід
- `/register` — Публічна сторінка реєстрації читача (`RegisterForm`).
- `LoginModal` (у `app/layout.tsx` всередині `ThemeProvider`) — модальне вікно входу за хешем `#login`.

### 3. Адмін-панель — Маршрут `admin`
Доступ закритий через `src/proxy.ts` і серверну перевірку `getSession()` в `admin/layout.tsx` (ролі `admin` і `manager`; усередині `proxy.ts` для `manager` також блокуються `/admin/all-users` і `/admin/edit-user`). Весь адмін-функціонал ізольований у `src/features/admin/`:
- `/admin` — Головна сторінка панелі.
- `/admin/all-users` — Керування користувачами (тільки `admin`; `AdminAllUsers` із лінивою модалкою `AddNewUser` через `next/dynamic`).
- `/admin/edit-user/[id]` — Сторінка редагування користувача (`EditUserForm`, тільки `admin`).
- `/admin/all-posts` — Керування постами (пошук, фільтри, зміна статусу, видалення; `admin` і `manager`).
- `/admin/add-post` — Створення поста з блоковим редактором Tiptap та студією картки/слайдера (`admin` і `manager`).
- `/admin/edit-post/[id]` — Редагування існуючого або архівного поста (`admin` і `manager`).
- `/admin/media` — Медіатека Cloudinary: перегляд, завантаження, фільтри та видалення (`admin` і `manager`; кнопка синхронізації — тільки `admin`).
- `/admin/calendar` — Сторінка-заглушка `ComingSoon` («У розробці v1.1»).

### 4. First-Party API Route Handlers (`app/api/`)
- `POST /api/auth/login` — Проксує логін на NestJS і встановлює `httpOnly` cookie `token` строком на **48 годин** (синхронізовано з серверним `JWT_EXPIRES_IN`).
- `POST /api/auth/logout` — Очищує cookie `token`.
- `GET /api/auth/me` — Миттєво повертає `{ user: null, isAuthenticated: false }` без запиту на бекенд, якщо куки `token` немає (запобігає холодному старту Neon для анонімних відвідувачів). Якщо кука є — перевіряє її на бекенді й очищує при `401`.
- `POST /api/admin/posts`, `PATCH /api/admin/posts/[id]`, `DELETE /api/admin/posts/[id]` — Проксують мутації постів на NestJS із cookie та виконують точкову ISR-інвалідацію (`revalidateTag` / `revalidatePath`).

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
