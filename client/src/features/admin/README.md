# Admin Feature Module (`client/src/features/admin`)

Ізольований модуль адміністративної панелі. Увесь код адмін-функціоналу (як поточного, так і майбутнього v1.1+) має жити тут, щоб гарантовано не потрапляти до публічних бандлів.

---

## Структура модуля

- **`config/admin-menus.ts`** — меню адмін-панелі для ролей `admin` (`adminMenuItems`) та `manager` (`managerMenuItems`) з `prefetch: false` для відкладеного завантаження підрозділів.
- **`shared/AdminChunkFallback.tsx`** — уніфікований fallback-компонент для `next/dynamic` під час підвантаження адмінських чанків.
- **`store/index.ts`** — точка входу `injectAdminSlice` (RTK 2 `combineSlices`) для лінивої реєстрації майбутніх адмінських слайсів і RTK Query API у спільному store без їхнього включення в публічний бандл.
- **`content/`** — блоковий редактор та керування постами (для ролей `admin` і `manager`):
  - **`api/posts.ts`** (`adminPostsApi`: `createPost`, `updatePost`, `deletePost`, `uploadMedia`, `fetchLinkPreview`) та **`api/posts.server.ts`** (`getAdminPosts`, `getAdminPostById`)
  - **`editor/`** — ізольований Tiptap v3 редактор (`PostEditorCanvas`, `EditorToolbar`, `BlockAnimation`, `InlineSliderNode`, `LinkPreviewNode`, `CalloutNode`, `AccordionNode`, `CtaButtonNode`, `DocumentCardNode`, `slash-commands.ts` із точкою розширення під AI-команди)
  - **`components/PostEditorWorkspace.tsx`** — робочий простір створення/редагування постів (з підтримкою безпечного режиму для `legacy_html`, індикатором розкладу в шапці та динамічною кнопкою відкладеної публікації)
  - **`components/CardCoverStudio.tsx`** — налаштування картки стрічки, дати й часу публікації (одразу / за розкладом / своя дата), тегів, slug і банера/слайдера Swiper із живим прев'ю
  - **`components/AdminAllPosts.tsx`** — таблиця керування постами з фільтрами (включно з `scheduled` — заплановані), швидким перемикачем статусу, кнопкою «Опублікувати зараз» та видаленням
  - **`utils/post-schedule.ts`** — утиліти конвертації локального часу (`datetime-local`) ↔ ISO-8601 UTC та перевірки запланованих публікацій
- **`media/`** — Медіатека Cloudinary (для ролей `admin` і `manager`):
  - **`api/media.ts`** (`adminMediaApi`, `MediaInUseError`)
  - **`components/MediaLibraryPanel.tsx`** — перегляд, пошук, фільтри за типом/папкою, drag-and-drop завантаження, безпечне видалення (з попередженням про використання в постах) та синхронізація Cloudinary (тільки `admin`)
  - **`components/MediaLibraryModal.tsx`** — універсальне модальне вікно вибору файлів для тулбара редактора, слайдерів, банерів і карток документів
- **`users/`** — функціонал керування користувачами (тільки для ролі `admin`):
  - **`api/users.ts`** (`usersApi`) та **`api/users.server.ts`** (`usersServerApi`)
  - **`components/AdminAllUsers/`** — таблиця користувачів (підвантажує `AddNewUser` ліниво через `next/dynamic`)
  - **`components/AddNewUser/`** — модалка створення користувача
  - **`components/EditUserForm/`** — форма редагування користувача

---

## Правила ізоляції та розширення (v1.1+)

1. **Публічні файли та `src/components/` не повинні імпортувати з `features/admin/**`** (перевіряється ESLint `no-restricted-imports`, `src/architecture.boundary.test.ts` та `npm run check:bundle-isolation`).
2. **Розмежування ролей (`manager` vs `admin`):** модулі `shared/`, `content/`, `media/`, `calendar/`, а також маршрути `app/admin/{page,layout}.tsx`, `all-posts`, `add-post`, `edit-post/[id]`, `media`, `calendar` не повинні імпортувати з `features/admin/users/**`.
3. **Майбутні модулі v1.1+** (редактор постів у `features/admin/content/`, календар у `features/admin/calendar/`) підключаються через `next/dynamic` (`ssr: false` для клієнтських редакторів) із `AdminChunkFallback`, а їхній Redux-стан — через `declare module '@/lib/redux/store'` + `injectAdminSlice(...)`.
