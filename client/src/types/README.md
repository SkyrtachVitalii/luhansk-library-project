# TypeScript Interfaces & Types (`client/src/types`)

Централізовані модулі типізації TypeScript для всього клієнтського додатка. Точка реекспорту — `index.ts`.

---

## Структура модулів типізації

| Папка / Файл | Призначення |
| :--- | :--- |
| **`api/api.types.ts`** | Спільні типи відповідей API (`PostsResponse`, пагінація, помилки). |
| **`api/post.types.ts`** | `IPost`, `PostLang`, `PostCategory`, `PostStatus`, `POST_STATUS`, `AdminPostStatusFilter`, `ADMIN_POST_STATUS_FILTER`, `ADMIN_POST_STATUS_FILTERS`, `ADMIN_POST_STATUS_LABELS`, `isAdminPostStatusFilter()`, `PostContentFormat`, `PostCoverConfig`, `PostSlide`, `TiptapDoc`, `TiptapNode`, `TiptapMark`, `LinkPreviewData`, `POST_CATEGORY_LABELS`, `FEED_CATEGORIES`, `STATIC_PAGE_CATEGORIES`, `POST_LANGS`, `POST_CATEGORIES`, `getPostUrl()`, `isCloudinaryUrl()`. |
| **`api/media.types.ts`** | `IMediaAsset`, `MediaResourceType`, `MediaFilterType`, `MediaUsagePost`, `MediaUsageResponse`, `PaginatedMediaResponse`, `MediaSyncResponse`, `getCloudinaryThumbnailUrl()`, `formatFileSize()`. |
| **`api/user.types.ts`** | `IUser` (без `passwordHash`), `UserRole` (`"user" \| "manager" \| "admin"`), `UserGender`, `SessionPayload`, `tableUserData`. |
| **`components/layout.types.ts`** | `MenuItem` (включно з `requiresAuth`, `allowedRoles`, `matchPrefix`, `prefetch`), `SocialLink`, `SocialHelp` та пропси макетів навігації й `PaginationProps` (`scrollTarget`, `scrollOffset`, `scrollBehavior`, `disableAutoScroll`). |
| **`components/preloader.types.ts`** | Типи стану та пропсів анімованого прелоадера. |
| **`common/scroll.types.ts`** | Типи та опції універсального header-aware скролу (`ScrollTarget`, `ScrollToElementOptions`, `ScrollToTopOptions`). |
| **`common/timer.types.ts`** | Допоміжний тип таймера `TimeoutId`. |
| **`hooks/index.ts`** | Типи кастомних хуків клієнта. |
| **`store/index.ts`** | Типи Redux-стану (`RootState`, `AppDispatch` реекспорти/контракти). |
