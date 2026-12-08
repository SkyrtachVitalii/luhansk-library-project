# Інструкції та контекст проєкту для Агента Antigravity

Цей проєкт є монорепозиторієм вебпорталу Луганської обласної універсальної наукової бібліотеки (ЛОУНБ), версія **v1.0**. Він складається з модулів `server` (бекенд), `client` (фронтенд) та допоміжних скриптів імпорту архіву (`/migration`, `server/prisma/`). (`server_old/` — заморожений архівний прототип, який не модифікується.)

---

## 1. Загальні правила для всього проєкту (Global Constraints)

- **Мова коду та типізація:** Весь проєкт використовує **TypeScript**. Завжди суворо типізуй функції, інтерфейси, DTO, пропси та стейти. Заборонено використовувати `any`.
- **Версія Node.js:** Проєкт стандартизований під **Node.js 24.x LTS** (`"engines": { "node": "24.x" }` у `client/package.json` та `server/package.json`).
- **Архітектурна ізоляція:** Модулі `server` і `client` мають бути ізольованими (спілкуються лише через HTTP REST API / Next.js rewrites / Route Handlers). Клієнт не має прямого доступу до БД.
- **Резерв під v1.1+ (НЕ ВИДАЛЯТИ):** Пакети та заготовки **WebSockets (`socket.io-client`, `client/src/lib/socket.ts`)** і **Redux Toolkit (`client/src/lib/redux/store.ts`, `postsSlice.ts`)** закладені на наступну ітерацію (`v1.1`) — їх не можна видаляти.
- **Тестування нового функціоналу:** Будь-які зміни бізнес-логіки, API чи UI-компонентів повинні супроводжуватися відповідними тестами:
  - `/server`: unit-тести (`*.spec.ts`) і Supertest E2E-тести (`test/*.e2e-spec.ts`) із мокнутою Prisma (`createMockPrismaService`);
  - `/client`: Jest + React Testing Library (`*.test.ts(x)`).

---

## 2. Модуль: SERVER (`/server`)

### Технологічний стек & Залежності
- **Framework:** NestJS v11 (`@nestjs/core`, `@nestjs/platform-express` / Express v5, CommonJS).
- **База даних:** PostgreSQL (**Neon**) через **Prisma v7** (`@prisma/client` + `@prisma/adapter-pg` + `pg`).
- **Авторизація та RBAC:** `@nestjs/jwt` (дефолтний TTL **48h** через `JWT_EXPIRES_IN`), `bcryptjs`, `cookie-parser`, `helmet`, `@nestjs/throttler` (на `/auth/login` і `/auth/register`), `AuthGuard`, `RolesGuard` (`@Roles(...)`), `ActiveAdminGuard` (жива перевірка ролі адміна в БД для `/users/*`), fail-fast `getJwtSecret()` (`src/auth/jwt-secret.ts`).
- **Валідація:** глобальний `ValidationPipe({ whitelist: true, transform: true })` у `src/setup-app.ts` + декоратори `class-validator` у DTO.
- **Медіафайли:** `multer` (пам'ять/буфер, ліміт за замовчуванням **4 MB** через `UPLOAD_MAX_SIZE_MB` під ліміт Vercel 4.5 MB, білий список MIME: JPEG, PNG, WebP, GIF, PDF) -> потокове завантаження в **Cloudinary**.
- **Serverless / Хостинг:** єдина конфігурація `setupApp(app)` для локального `src/main.ts` і Vercel-адаптера `api/index.ts`.
- **Тестування:** Jest + Supertest + `jest-mock-extended` (100% офлайн, без реальних запитів до Neon чи Cloudinary).

### Правила для Агента
- **Серверні помилки та CORS:** Не обгортай `HttpException` (`NotFoundException`, `ForbiddenException`, `BadRequestException`) у загальний `400` у контролерах. CORS конфігурується через `CORS_ORIGINS` у `setup-app.ts`.
- **Neon Serverless гігієна:** `PrismaService` використовує `max: 1` і `allowExitOnIdle: true` на Vercel, а `onModuleInit()` не викликає `$connect()` у serverless-середовищі, щоб не будити compute Neon без реального SQL-запиту. `GET /api/health` працює без БД.
- **Безпека даних:** Ніколи не повертай `passwordHash` за межі `AuthService` — використовуй `SafeUser` та `omit: { passwordHash: true }`.
- **Секрети JWT:** Не використовуй хардкодні фолбек-секрети в production/Vercel — використовуй `getJwtSecret()`.
- **Перевірка перед релізом:** `npm run lint`, `npx tsc --noEmit`, `npm run build` (`prisma generate && nest build`), `npm run test`, `npm run test:e2e`.

---

## 3. Модуль: CLIENT (`/client`)

### Технологічний стек & Залежності
- **Framework:** Next.js v16.5 (App Router, `src/proxy.ts`), React v19.3.
- **Стилі & UI:** Sass Modules (`*.module.scss`) + Tailwind CSS v3 + `@base-ui/react` / shadcn + `next-themes` на спільних CSS-змінних (`:root` і `.dark`).
- **Безпека та HTML:** `jose` (перевірка JWT у `src/proxy.ts` з fail-closed режимом у prod), `isomorphic-dompurify@3.19.0` (санітизація HTML у `SafeHTML` і `SingleOldPost`).
- **Анімації:** GSAP (`gsap.context()` / `useGSAP` з обов'язковим очищенням).
- **Тестування:** Jest + `@testing-library/react` + `jest-environment-jsdom`.

### Правила для Агента
- **Server Components за замовчуванням:** Використовуй `"use client"` лише там, де потрібні хуки, Redux, GSAP або інтерактивність браузера.
- **First-Party Cookies та економія Neon:**
  - Браузерні мутації автентифікації та `GET /api/auth/me` йдуть через Route Handlers (`src/app/api/auth/*`), решта `/api/*` — через `rewrites` у `next.config.ts`.
  - `GET /api/auth/me` не звертається до бекенду, якщо куки `token` немає; `Header.tsx` перевіряє сесію на mount та по події `auth-change` (не на кожен `pathname`).
  - Публічні сторінки та архіви кешуються в `src/api/posts.server.ts` через `revalidate` і `React.cache()`.
- **Стан v1.0 для постів/календаря/каталогу:** У v1.0 не реалізується редактор постів; незавершені розділи (`/calendar`, `/e-catalog`, `/admin/all-posts`, `/admin/add-post`, `/admin/calendar`) використовують `ComingSoon`, щоб уникнути 404.
- **Перевірка перед релізом:** `npm run lint`, `npx next typegen`, `npx tsc --noEmit`, `npm run test`, `npm run build`.

---

## 4. Модуль: MIGRATION (`/migration` та `server/prisma/`)

- **Стек:** Скрипти імпорту працюють у контексті серверних залежностей (`@prisma/client`, `cloudinary`, `sharp`) через `ts-node`.
- **Безпека та ідемпотентність:** Пакетна обробка, логування, `upsert` за унікальним `oldId` (`Post.oldId`), міграції схеми виконуються через `DIRECT_URL` (`server/prisma.config.ts`).

---

## 5. Файли, які Агенту ЗАБОРОНЕНО чіпати самостійно

Без прямої команди користувача у чаті агент **не має права модифікувати**:
1. Конфігураційні файли: `next.config.ts`, `tsconfig.json` (та `tsconfig.build.json`), `server/vercel.json`.
2. Файли конфігурації ESLint та Jest (`eslint.config.mjs`, `jest.config.ts`, `test/jest-e2e.json`).
3. Базові налаштування підключення до БД (`server/prisma.config.ts`, `server/prisma/schema.prisma`, `server/src/prisma/prisma.service.ts`) без погодження міграцій/пулу.
4. Заморожену папку `server_old/`.
