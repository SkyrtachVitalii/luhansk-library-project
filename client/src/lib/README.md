# Core Library & State Management (`client/src/lib` та `client/src/api`)

Папка `lib` містить утиліту класів, налаштування Redux Toolkit та клієнт WebSockets (зарезервовані під v1.1). HTTP-запити до бекенду організовані в `client/src/api/`.

---

## HTTP API Client (`client/src/api/`)

- **`config.ts`** — `BACKEND_URL` (серверний, з нормалізацією `localhost` -> `127.0.0.1`), `PUBLIC_BACKEND_URL`, `API_URL`, `FETCH_TIMEOUT_MS` (15 с) та уніфікована обгортка `fetchApi<T>`.
- **`auth.ts` / `auth.server.ts`** — клієнтський `authApi` (`login`, `logout`, `me`, `register`) і серверний `getSession()`.
- **`posts.server.ts`** — серверні методи `getList`, `getLatest`, `getPageContent`, `getPost` із `React.cache()`, тегами `posts:*` та `revalidate` (1 год для списків, 24 год для архіву).
- **`users.ts` / `users.server.ts`** — клієнтський `usersApi` (`createUser`, `updateUser`, `deleteUser`) та серверний `usersServerApi` (`getAllUsers`, `getUserById`).

---

## Redux Toolkit (`client/src/lib/redux/`) — резерв під v1.1+

- **`store.ts`** — конфігурація store. У v1.0 публічні сторінки завантажуються на сервері через `posts.server.ts`.
- **`StoreProvider.tsx`** — клієнтський `<Provider store={store}>`.
- **`slices/postsSlice.ts`** — заготовка слайсу для майбутньої клієнтської логіки адмінки.

---

## WebSockets (`client/src/lib/socket.ts`) — резерв під v1.1

Клієнт `socket.io-client` підключений до `PUBLIC_BACKEND_URL` з `autoConnect: false`. Шлюз на стороні NestJS і реалтайм-функціонал заплановані на версію **v1.1** (після переїзду з Vercel Serverless на stateful-хостинг).

---

## Утиліти (`client/src/lib/utils.ts`)

- **`cn(...inputs)`** — об'єднання Tailwind-класів через `clsx` + `tailwind-merge`.
