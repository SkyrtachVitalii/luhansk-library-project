# Luhansk Library — Server Module (`NestJS 11 + Prisma 7`)

Бекенд-сервіс вебпорталу Луганської обласної універсальної наукової бібліотеки (версія **v1.0**). Побудований на **NestJS 11** (Express 5), **Prisma 7** (**Neon PostgreSQL**) та **Cloudinary**, з підтримкою як локального запуску, так і serverless-деплою на **Vercel**.

---

## Архітектура та модулі (`src/`)

- **`main.ts`** — локальна точка входу (`PORT ?? 5000`) з `enableShutdownHooks()` для коректного закриття пулу БД та підключенням Swagger (`setupSwagger(app)`).
- **`api/index.ts`** — serverless-адаптер для Vercel (`ExpressAdapter` + кешування `serverPromise` зі скиданням при збої холодного старту) із підключенням Swagger (`setupSwagger(app)`).
- **`setup-app.ts`** — спільна конфігурація Express/Nest: префікс `/api`, `helmet()` (з послабленням CSP/COEP лише на `/api/docs*` для Swagger UI), CORS (`CORS_ORIGINS`), глобальний `ValidationPipe({ whitelist: true, transform: true })`, `cookie-parser`.
- **`swagger.ts`** — OpenAPI 3.0 документація (`@nestjs/swagger`) на маршруті `/api/docs` (JSON: `/api/docs-json`, YAML: `/api/docs-yaml`) зі схемами безпеки Bearer JWT і `httpOnly` cookie `token`, а також завантаженням UI-асетів з CDN у середовищі Vercel (`VERCEL`). Вимкнути можна через `SWAGGER_ENABLED=false`.
- **`prisma/`** — `PrismaService` з `@prisma/adapter-pg` та `pg.Pool` (`max: 1`, `allowExitOnIdle: true` на Vercel; ліниве підключення на serverless без `$connect()` під час `onModuleInit`; гарантоване закриття пулу в `try/finally` під час `onModuleDestroy`).
- **`auth/`** — реєстрація (`RegisterDto` без поля `role`), вхід (`httpOnly` `token` cookie + JSON `token`, дефолтний TTL **48 год** через `JWT_EXPIRES_IN`), вихід, `GET /api/auth/me`, захист від brute-force (`ThrottlerGuard` на `/login` та `/register`), спільні типи `JwtPayload`/`AuthenticatedRequest` (`auth.types.ts`), декоратори `@Roles(...)` і `@CurrentUser()`, гварди `AuthGuard`, `RolesGuard`, `ActiveAdminGuard` (жива перевірка актуальної ролі адміна в БД), fail-fast `getJwtSecret()` (`jwt-secret.ts`).
- **`users/`** — захищений адмін-CRUD (`GET`, `GET /:id`, `POST`, `PATCH /:id`, `DELETE /:id`) із нормалізацією email (lowercase), перехопленням Prisma `P2002`, забороною самовидалення, самозниження ролі та видалення/пониження останнього адміністратора; суворий тип `SafeUser` (`omit: { passwordHash: true }`).
- **`posts/`** — публічне читання (`GET /api/posts` з обмеженнями пагінації `1 <= limit <= 100`, `page >= 1`, `GET /api/posts/old/:id` через `ParseIntPipe` із чесним `404`) та захищене створення (`POST /api/posts` для `admin` і `manager`). Індекс `Post(lang, createdAt DESC)` оптимізує головну стрічку.
- **`upload/`** — завантаження файлів у Cloudinary (`POST /api/upload` для `admin` і `manager`) із фільтром MIME (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `application/pdf`), `resource_type: 'raw'` для PDF і `'auto'` для зображень, перевіркою `CLOUDINARY_*` у проді та лімітом розміру `UPLOAD_MAX_SIZE_MB` (за замовчуванням **4 MB** під ліміт 4.5 MB Vercel).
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
| `GET /api/posts` | Публічний | Пагінований список постів (`page >= 1`, `limit <= 100`, `category`, `lang`) |
| `GET /api/posts/old/:id` | Публічний | Отримання поста за архівним `oldId` (`404`, якщо відсутній) |
| `POST /api/posts` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Створення поста з DTO-валідацією |
| `POST /api/upload` | `AuthGuard` + `RolesGuard` (`admin`, `manager`) | Завантаження зображення/PDF (<= `UPLOAD_MAX_SIZE_MB` MB) у Cloudinary |
| `GET /api/users` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Список усіх користувачів (`SafeUser[]`) |
| `GET /api/users/:id` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Користувач за ID |
| `POST /api/users` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Створення користувача з вибором ролі |
| `PATCH /api/users/:id` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Оновлення профілю, ролі або пароля (без самозниження/втрати останнього адміна) |
| `DELETE /api/users/:id` | `AuthGuard` + `RolesGuard(admin)` + `ActiveAdminGuard` | Видалення користувача (окрім власного акаунта й останнього адміна) |

---

## Змінні оточення та створення головного адміністратора

Повний шаблон змінних оточення знаходиться у файлі [`.example.env`](./.example.env) (скопіюйте його в `.env` локально та заповніть реальними значеннями; `.env` не комітиться в Git).

- `DATABASE_URL` використовується в рантаймі через PgBouncer (`-pooler`).
- `DIRECT_URL` використовується Prisma CLI для міграцій (`prisma.config.ts`) та скриптів сідингу.
- `JWT_SECRET` обов'язковий у `production` / `VERCEL` (fail-fast) і має збігатися зі значенням на клієнті; `JWT_EXPIRES_IN` за замовчуванням дорівнює `48h`.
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
