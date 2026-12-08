# Admin Feature Module (`client/src/features/admin`)

Ізольований модуль адміністративної панелі. Увесь код адмін-функціоналу (як поточного, так і майбутнього v1.1+) має жити тут, щоб гарантовано не потрапляти до публічних бандлів.

---

## Структура модуля

- **`config/admin-menus.ts`** — меню адмін-панелі для ролей `admin` (`adminMenuItems`) та `manager` (`managerMenuItems`) з `prefetch: false` для відкладеного завантаження підрозділів.
- **`shared/AdminChunkFallback.tsx`** — уніфікований fallback-компонент для `next/dynamic` під час підвантаження адмінських чанків.
- **`store/index.ts`** — точка входу `injectAdminSlice` (RTK 2 `combineSlices`) для лінивої реєстрації майбутніх адмінських слайсів і RTK Query API у спільному store без їхнього включення в публічний бандл.
- **`users/`** — функціонал керування користувачами (тільки для ролі `admin`):
  - **`api/users.ts`** (`usersApi`) та **`api/users.server.ts`** (`usersServerApi`)
  - **`components/AdminAllUsers/`** — таблиця користувачів (підвантажує `AddNewUser` ліниво через `next/dynamic`)
  - **`components/AddNewUser/`** — модалка створення користувача
  - **`components/EditUserForm/`** — форма редагування користувача

---

## Правила ізоляції та розширення (v1.1+)

1. **Публічні файли та `src/components/` не повинні імпортувати з `features/admin/**`** (перевіряється ESLint `no-restricted-imports`, `src/architecture.boundary.test.ts` та `npm run check:bundle-isolation`).
2. **Розмежування ролей (`manager` vs `admin`):** модулі `shared/`, `content/`, `calendar/`, а також маршрути `app/admin/{page,layout}.tsx`, `all-posts`, `add-post`, `calendar` не повинні імпортувати з `features/admin/users/**`.
3. **Майбутні модулі v1.1+** (редактор постів у `features/admin/content/`, календар у `features/admin/calendar/`) підключаються через `next/dynamic` (`ssr: false` для клієнтських редакторів) із `AdminChunkFallback`, а їхній Redux-стан — через `declare module '@/lib/redux/store'` + `injectAdminSlice(...)`.
