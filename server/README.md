# Luhansk Library — Server Module (`NestJS 11 + Prisma 7`)

Бекенд-сервіс вебпорталу Луганської обласної універсальної наукової бібліотеки (версія **v1.0**). Побудований на **NestJS 11** (Express 5), **Prisma 7** (**Neon PostgreSQL**) та **Cloudinary**, з підтримкою як локального запуску, так і serverless-деплою на **Vercel**.

---

## Архітектура та модулі (`src/`)

- **`main.ts`** — локальна точка входу (`PORT ?? 5000`) з `enableShutdownHooks()` для коректного закриття пулу БД та підключенням Swagger (`setupSwagger(app)`).
- **`api/index.ts`** — serverless-адаптер для Vercel (`ExpressAdapter` + кешування `serverPromise` зі скиданням при збої холодного старту) із підключенням Swagger (`setupSwagger(app)`).
- **`setup-app.ts`** — спільна конфігурація Express/Nest: префікс `/api`, `helmet()` (з послабленням CSP/COEP лише на `/api/docs*` для Swagger UI), CORS (`CORS_ORIGINS`), глобальний `ValidationPipe({ whitelist: true, transform: true })`, `json({ limit: '2mb' })`, `urlencoded({ extended: true, limit: '2mb' })`, `cookie-parser`.
- **`swagger.ts`** — OpenAPI 3.0 документація (`@nestjs/swagger`) на маршруті `/api/docs` (JSON: `/api/docs-json`, YAML: `/api/docs-yaml`) зі схемами безпеки Bearer JWT і `httpOnly` cookie `token`, а також завантаженням UI-асетів з CDN у середовищі Vercel (`VERCEL`). Вимкнути можна через `SWAGGER_ENABLED=false`.
- **`prisma/`** — `PrismaService` з `@prisma/adapter-pg` та `pg.Pool` (`max: 1`, `allowExitOnIdle: true` на Vercel; ліниве підключення на serverless без `$connect()` під час `onModuleInit`; гарантоване закриття пулу в `try/finally` під час `onModuleDestroy`).
- **`auth/`** — реєстрація (`RegisterDto` без поля `role`), вхід (`httpOnly` `token` cookie + JSON `token`, дефолтний TTL **48 год** через `JWT_EXPIRES_IN`), вихід, `GET /api/auth/me`, захист від brute-force (`ThrottlerGuard` на `/login` та `/register`), спільні типи `JwtPayload`/`AuthenticatedRequest` (`auth.types.ts`), декоратори `@Roles(...)` і `@CurrentUser()`, гварди `AuthGuard`, `OptionalAuthGuard` (м'яка перевірка токена для публічних маршрутів із розширенням прав), `RolesGuard`, `ActiveAdminGuard` (жива перевірка актуальної ролі адміна в БД), fail-fast `getJwtSecret()` (`jwt-secret.ts`).
- **`catalog/`** — інтеграція електронного каталогу з АБІС **UniLib (Firebird)** через `node-firebird` та `basic-ftp`: параметризований компілятор `UNF_1`/`OPTIONS`/`INVTYPES_52`, пошук по `DESCRIP_2` з пагінацією та сортуванням, детальні картки з наявністю примірників (`LOCATIONS_23`/`ASERVICE_13`), завантаження PDF електронної бібліотеки (`l-ftp`), експорт «Відібраного» у `.doc`, а також діагностика й скидання кешу для `admin`/`manager`. Працює відмовостійко, якщо `UNILIB_DSN` не налаштовано або Firebird недоступний.
- **`users/`** — захищений адмін-CRUD (`GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id`) із нормалізацією email (lowercase), перехопленням Prisma `P2002`, забороною самовидалення, самозниження ролі та видалення/пониження останнього адміністратора; суворий тип `SafeUser` (`omit: { passwordHash: true }`).
- **`posts/`** — публічне читання (`GET /api/posts` лише для `status: 'published'` із `publishedAt <= now` та сортуванням за `publishedAt DESC, id DESC`, фільтрами `category`, `lang`, `tag`, `search`, `homeOnly`; `GET /api/posts/by-slug/:slugOrId`; `GET /api/posts/old/:id`) та захищений адмін-CRUD для `admin` і `manager` (`GET /api/posts/admin` з фільтром `status` включно з `scheduled`, `GET /api/posts/admin/:id`, `POST /api/posts`, `PATCH /api/posts/:id`, `DELETE /api/posts/:id`, `POST /api/posts/link-preview` з SSRF-захистом). Підтримує відкладену публікацію за `publishedAt`, бекдейтинг, збереження дати в чернетках (`draft`), а також гібридне збереження (`legacy_html` та `tiptap_json` із серверою валідацією вузлів, URL і `coverConfig`). Індекси `Post` оптимізують вибірки за статусом, `showOnHome`, категорією, мовою та `publishedAt DESC`.
- **`upload/`** — завантаження файлів у Cloudinary (`POST /api/upload` для `admin` і `manager`) із фільтром MIME (`JPEG`, `PNG`, `WebP`, `GIF`, `PDF`, `DOC/DOCX`, `XLS/XLSX`, `PPT/PPTX`, `TXT`, `CSV`, `ZIP`), `resource_type: 'raw'` для не-зображень і `'auto'` для зображень, автоматичним збереженням запису в `MediaAsset`, перевіркою `CLOUDINARY_*` у проді та лімітом розміру `UPLOAD_MAX_SIZE_MB` (за замовчуванням **4 MB** під ліміт 4.5 MB Vercel).
- **`media/`** — керування медіатекою (`GET /api/media`, `POST /api/media/upload`, `GET /api/media/:id/usage`, `DELETE /api/media/:id` із 409-захистом від видалення файлів, задіяних у постах, і `POST /api/media/sync` для синхронізації Cloudinary для `admin`).
- **`app.controller.ts`** — `GET /api` та легкий `GET /api/health` (без запиту в БД).

---

## Таблиця REST API та RBAC

| Метод та маршрут | Доступ | Опис |
| :--- | :--- | :--- |
| `GET /api` | Публічний | Базовий статус |
| `GET /api/health` | Публічний | Healthcheck без пробудження Neon |
| `GET /api/docs` | Публічний (якщо `SWAGGER_ENABLED !== 'false'`) | Інтерактивна документація Swagger UI (специфікація: `/api/docs-json`, `/api/docs-yaml`) |
| `POST /api/auth/register` | Публічний + `ThrottlerGuard` | Реєстрація читача (`role` примусово `user`) |
| `POST /api/auth/login` | Публічний + `ThrottlerGuard` | Авторизація, видача JWT (48 год за замовчуванням) та `httpOnly` cookie |
| `POST /api/auth/logout` | Публічний | Очищення `token` cookie |
| `GET /api/auth/me` | `AuthGuard` | Поточний `SafeUser` за JWT |
| `GET /api/posts` | Публічний | Пагінований список опублікованих постів (`publishedAt <= now`, сортування `publishedAt DESC`; `page >= 1`, `limit <= 100`, `category`, `lang`, `tag`, `search`, `homeOnly`) |
| `GET /api/posts/by-slug/:slugOrId` | Публічний | Отримання опублікованого поста (`publishedAt <= now`) за `slug`, архівним `oldId` або `id` |
| `GET /api/posts/old/:id` | Публічний | Отримання опублікованого поста (`publishedAt <= now`) за архівним `oldId` (`404`, якщо відсутній) |
| `GET /api/posts/admin` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Пагінований список усіх постів (включно з чернетками, `status=scheduled` та архівом) з фільтрами |
| `GET /api/posts/admin/:id` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Отримання будь-якого поста за `id` для редагування |
| `POST /api/posts` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Створення поста (`tiptap_json` / `legacy_html`, `coverConfig`, `slug`, `status`, `publishedAt`) |
| `PATCH /api/posts/:id` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Оновлення поста за `id` |
| `DELETE /api/posts/:id` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Видалення поста за `id` |
| `POST /api/posts/link-preview` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) + `@Throttle` | SSRF-захищене отримання OpenGraph-метаданих посилання |
| `POST /api/upload` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Завантаження зображення, PDF або документа (<= `UPLOAD_MAX_SIZE_MB` MB) у Cloudinary + запис `MediaAsset` |
| `GET /api/media` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Пагінований список медіафайлів (`type`, `folder`, `search`) та список папок |
| `POST /api/media/upload` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Завантаження файлу з вибором папки `folder` і `alt` у `MediaAsset` |
| `POST /api/media/sync` | `AuthGuard` + `RolesGuard(admin)` + `@Throttle` | Імпорт / оновлення існуючих файлів Cloudinary у `MediaAsset` |
| `GET /api/media/:id/usage` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Перевірка постів, які посилаються на медіафайл |
| `DELETE /api/media/:id` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Видалення файлу з Cloudinary та БД (`409`, якщо використовується без `?force=true`) |
| `GET /api/users` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Список усіх користувачів (`SafeUser[]`) |
| `GET /api/users/:id` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Користувач за ID |
| `POST /api/users` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Створення користувача з вибором ролі |
| `PATCH /api/users/:id` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Оновлення профілю, ролі або пароля (без самозниження/втрати останнього адміна) |
| `DELETE /api/users/:id` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Видалення користувача (окрім власного акаунта й останнього адміна) |
| `GET /api/catalog/config` | Публічний | Конфігурація полів пошуку (`OPTIONS 200..299`), фондів (`ORG_TREE_41`), видів ресурсів і сортувань (з фолбеком) |
| `POST /api/catalog/search` | Публічний (`OptionalAuthGuard`) + `@Throttle` | Параметризований пошук в UniLib `DESCRIP_2` із пагінацією та сортуванням |
| `GET /api/catalog/records/:id` | Публічний (`OptionalAuthGuard`) | Повна картка видання + наявність примірників (`LOCATIONS_23` / `ASERVICE_13`) |
| `POST /api/catalog/records/batch` | Публічний (`OptionalAuthGuard`) | Пакетне завантаження записів за масивом `ids[]` (до 100) для вкладки «Відібране» |
| `POST /api/catalog/export` | Публічний (`OptionalAuthGuard`) + `@Throttle` | Експорт відібраних записів у Word-сумісний `.doc` файл |
| `GET /api/catalog/files/:recno` | `AuthGuard` | Завантаження локального PDF/файлу електронної бібліотеки (`l-ftp`) для авторизованих користувачів |
| `GET /api/catalog/status` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Діагностика підключення до UniLib Firebird та лічильники фонду `DESCRIP_2` |
| `POST /api/catalog/cache/clear` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Скидання кешу метаданих `UNF_1` / `OPTIONS` / `ORG_TREE_41` |

---

## Змінні оточення та створення головного адміністратора

Повний шаблон змінних оточення знаходиться у файлі [`.example.env`](./.example.env) (скопіюйте його в `.env` локально та заповніть реальними значеннями; `.env` не комітиться в Git).

- `DATABASE_URL` використовується в рантаймі через PgBouncer (`-pooler`).
- `DIRECT_URL` використовується Prisma CLI для міграцій (`prisma.config.ts`) та скриптів сідингу.
- `JWT_SECRET` обов'язковий у `production` / `VERCEL` (fail-fast) і має збігатися зі значенням на клієнті; `JWT_EXPIRES_IN` за замовчуванням дорівнює `48h`.
- `UNILIB_DSN`, `UNILIB_USER_NAME`, `UNILIB_PASSWORD` — параметри підключення до Firebird-бази UniLib (`firebird:dbname=...;charset=utf8`); `UNILIB_BOOKS_DIR` — опційний локальний шлях до PDF електронної бібліотеки; `UNILIB_WRITE_STATS` (`false` за замовчуванням) — увімкнення запису статистики в `STATISTIC_ACCUM`.
- **Створення першого адміністратора:** винесено в окрему інструкцію [`docs/CREATE_ADMIN.md`](./docs/CREATE_ADMIN.md) (ідемпотентний скрипт `npm run seed:admin`).

---

## Скрипти та тестування (Node.js 24.x LTS)

```bash
npm install           # автоматично запускає postinstall: prisma generate
npm run start:dev     # розробка з watch
npm run lint          # перевірка ESLint (без автозмін)
npm run lint:fix      # ESLint з автовиправленням
npx tsc --noEmit      # перевірка типів
npm run build         # prisma generate && nest build
npm run test          # unit-тести (100% офлайн)
npm run test:e2e      # Supertest E2E-тести (100% офлайн)
npm run seed:admin    # створення / оновлення головного адміністратора (див. docs/CREATE_ADMIN.md)
```

### Архітектура офлайн-тестів
Усі unit- та E2E-тести працюють без підключення до хмарної БД Neon та Cloudinary API:
- `src/prisma/prisma.mock.ts` (`createMockPrismaService()` на `jest-mock-extended`) надає типізований `MockPrismaService`.
- E2E-тести (`test/*.e2e-spec.ts`) піднімають `AppModule` через `setupApp()` і перевіряють HTTP-коди, DTO-валідацію, cookies, RBAC-гарди (включно з `ActiveAdminGuard`) та multipart-завантаження зображень/PDF з мокнутим Cloudinary.

---

## Стратегія гілок Git та Docker

- **Docker:** `server/Dockerfile` використовує multi-stage збірку на `node:24-alpine` (запуск `node dist/src/main` під користувачем `node`) із підтримкою `npx prisma migrate deploy` та `npm run seed:admin`. Повні інструкції локального та VPS-запуску наведені в кореневому [`../README.md`](../README.md).
- Усі робочі гілки (`feature/*`, `fix/*`, `refactor/*`, `chore/*`, `docs/*`) створюються **від гілки `dev`** і вливаються назад у **`dev`** (залежно від задачі).
- **У гілку `main` дозволено мерджити виключно гілку `dev`.**
