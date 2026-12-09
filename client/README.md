# Luhansk Library — Client Module (Next.js 16 Application)

Фронтенд-частина вебпорталу Луганської обласної універсальної наукової бібліотеки (версія **v1.0**). Додаток побудований на **Next.js 16.5 (App Router)** і **React 19.3** з чітким розділенням відповідальності між клієнтом та сервером **NestJS**.

---

## Архітектура та взаємодія з бекендом

Фронтенд працює **виключно через HTTP REST API** із бекенд-сервером `server` (NestJS 11 + Prisma 7 + Neon PostgreSQL). Клієнтський модуль не містить прямих підключень до бази даних.

```mermaid
graph LR
    Browser[Браузер] -->|ISR / SSR| Next[Next.js 16 App Router]
    Browser -->|POST /api/auth/login, logout & GET /auth/me| AuthRoutes[Next.js Route Handlers]
    AuthRoutes -->|First-Party Cookie| Nest[NestJS Server :5000 / Vercel]
    Browser -->|/api/users/*, /api/upload| Rewrites[Next.js rewrites]
    Rewrites --> Nest
    Next -->|revalidate + React.cache| Nest
    Nest --> Neon[(Neon PostgreSQL)]
    Nest --> Cloudinary[Cloudinary CDN]
```

> **Примітка для v1.1+:** Пакети `socket.io-client` (`src/lib/socket.ts`) та Redux Toolkit (`src/lib/redux/`) збережені в проєкті як підготовка до наступної ітерації (реалтайм-сповіщення та блоковий редактор новин).

---

## Технологічний стек

- **Фреймворк:** Next.js `v16.5.x` (App Router, `src/proxy.ts`) + React `v19.3.x`
- **Мова та рантайм:** TypeScript `v5.9.x`, Node.js `24.x` LTS
- **Стилізація та UI:** SCSS Modules (`*.module.scss`) + Tailwind CSS `v3.4` + `@base-ui/react` / `shadcn` + `next-themes`
- **Форми та валідація:** `zod` (`v4`) + `react-hook-form` + `@hookform/resolvers`
- **Анімації:** GSAP `v3.15.x`
- **Безпека та HTML:** `jose` (перевірка JWT у `proxy.ts`), `isomorphic-dompurify@3.19.0` (XSS-санітизація в `SafeHTML` та `SingleOldPost`)
- **Резерв v1.1+:** Redux Toolkit `v2.16.x`, `socket.io-client` `v4.8.x`
- **Тестування:** Jest `v30.5.x` + `@testing-library/react` + `jest-environment-jsdom`

---

## Змінні оточення (Environment Variables)

Для локальної розробки скопіюйте [`.example.env`](./.example.env) у `.env.local` в папці `client` (або задайте змінні для Build + Runtime на Vercel):

```env
# Внутрішня адреса NestJS-бекенду для SSR, Route Handlers і next.config.ts rewrites
BACKEND_API_URL=http://localhost:5000

# Публічна адреса бекенду (резерв під WebSockets у v1.1)
NEXT_PUBLIC_API_URL=http://localhost:5000

# Публічний URL фронтенду (для metadataBase та OpenGraph)
PUBLIC_SITE_URL=http://localhost:3000

# Секретний ключ для перевірки JWT у proxy.ts (має бути ідентичним серверному)
JWT_SECRET=your_jwt_secret_key
```

---

## Скрипти запуску (Node.js 24.x LTS)

Усі команди виконуються з папки `client`:

```bash
npm run dev        # режим розробки на http://localhost:3000
npm run lint                   # перевірка ESLint (включно з межами features/admin)
npx next typegen               # генерація route-типів Next.js
npx tsc --noEmit               # перевірка типів TypeScript
npm run test                   # запуск Jest + RTL тестів
npm run build                  # продакшен-збірка
npm run check:bundle-isolation # аудит .next-маніфестів на відсутність адмін-чанків у публічних маршрутах
npm run start                  # запуск зібраного додатка
```

---

## Структура каталогу `client/src`

- **`proxy.ts`** — захист маршрутів `/admin/:path*` через `jose` (fail-closed у production за відсутності `JWT_SECRET`; для `manager` блокує `/admin/all-users` і `/admin/edit-user`).
- **`api/`** — публічні/авторизаційні клієнтські (`auth.ts`, `config.ts`) та серверні (`auth.server.ts`, `posts.server.ts`) API-клієнти (при недоступності бекенду або порожній відповіді `posts.server.ts` викликає `connection()`, щоб офлайн-білд Docker не запікав порожні ISR-заглушки).
- **`app/`** — маршрути App Router: `(website)`, `admin`, `register`, та first-party Route Handlers `api/auth/{login,logout,me}`.
- **`components/`** — спільні та публічні UI-компоненти (Header, Footer, AsideMenu, PostList, Pagination, ScrollManager, SingleOldPost, SafeHTML, RegisterForm, ComingSoon, UI Primitives).
- **`features/admin/`** — ізольований модуль адмін-панелі (`config/`, `shared/`, `store/`, `users/`) із лінивим завантаженням чанків (`next/dynamic`, `prefetch: false`, `injectAdminSlice`).
- **`features/catalog/`** — модуль електронного каталогу (`/e-catalog`) на базі `zod` + `react-hook-form` та API-інтеграції з UniLib (`/api/catalog/*`).
- **`config/`** — публічні меню сайту (`menus.ts`) та константи (`constants.ts`).
- **`hooks/`** — кастомні хуки (`useAccessibility.ts`, `useHeaderScroll.ts`, `useWindowWidth.ts`).
- **`lib/`** — утиліта `cn()` (`utils.ts`), Redux Store (`redux/` з підтримкою `combineSlices` lazy slices) та `socket.ts`.
- **`types/`** — централізовані TypeScript-інтерфейси (`api/`, `common/`, `components/`, `hooks/`, `store/`).
- **`utils/`** — постпроцесинг архівного HTML (`fixLegacyContent.ts`) та універсальний header-aware скрол (`scroll.ts`).
- **`architecture.boundary.test.ts`** — статичний Jest-запобіжник меж між публічним, менеджерським і адмінським кодом.

---

## Стратегія гілок Git та Docker

- **Docker:** `client/Dockerfile` використовує multi-stage збірку на `node:24-alpine` з умовним `output: 'standalone'` (`DOCKER_BUILD=true` у `next.config.ts`, без впливу на збірку Vercel). Повні інструкції локального та VPS-запуску наведені в кореневому [`../README.md`](../README.md).
- Усі робочі гілки (`feature/*`, `fix/*`, `refactor/*`, `chore/*`, `docs/*`) створюються **від гілки `dev`** і вливаються назад у **`dev`** (залежно від задачі).
- **У гілку `main` дозволено мерджити виключно гілку `dev`.**
