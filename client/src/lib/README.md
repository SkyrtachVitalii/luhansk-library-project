# Core Library & State Management (`client/src/lib`)

Папка `lib` містить ядро стейт-менеджменту (Redux Toolkit), послуги взаємодії з бекенд REST API та підключення до веб-сокетів.

---

## 📦 Redux Toolkit (`client/src/lib/redux`)

Управління станом додатку побудовано на **Redux Toolkit v2**:

### 1. Store та Провайдер
- **`store.ts`** — Конфігурація Redux store. Сторінки сайту більше не ходять у RTK Query: пости вантажить `@/api/posts.server` на сервері.
- **`StoreProvider.tsx`** — Client Component провайдер (`<Provider store={store}>`), що обгортає додаток у `layout.tsx`.

### 2. Redux Slice — `slices/postsSlice.ts`
- Зберігає локальний стан вибраної категорії, поточної сторінки або фільтрів.

---

## 🌐 HTTP API Client (`client/src/api/`)

Серверні фетчери для **Server Components** (`posts.server.ts`, `auth.server.ts`, `users.server.ts`):

- **`postsServerApi.getPageContent(category, lang)`** — один архівний пост, який є вмістом статичної сторінки.
- **`postsServerApi.getList({ category, page, lang })`** — стрічка з пагінацією.
- **`postsServerApi.getPost(oldId)`** — стаття за архівним ID.
- **`getSession()`** — читає JWT з httpOnly-куки і питає бекенд `/api/auth/me`.

---

## 🔌 WebSockets (`client/src/lib/socket.ts`)

Налаштування **Socket.io** клієнта для зв'язку в реальному часі:
```typescript
import { io } from 'socket.io-client';

const URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

export const socket = io(URL, {
  autoConnect: false, // Підключення викликається вручну у потрібному місці
});
```
Забезпечує синхронізацію нових сповіщень та подій між сервером та клієнтом.
