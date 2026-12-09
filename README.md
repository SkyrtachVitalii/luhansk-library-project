# Вебпортал ЛОУНБ (`luhansk-library`)

Монорепозиторій вебпорталу Луганської обласної універсальної наукової бібліотеки (**v1.0**).

## Структура модулів

- **[`client/`](./client/README.md)** — фронтенд на **Next.js 16.5** (App Router), **React 19.3**, **TypeScript**, **Zod v4 + React Hook Form**, `@base-ui/react`, Tailwind CSS та SCSS Modules.
- **[`server/`](./server/README.md)** — бекенд на **NestJS 11**, **Prisma 7** (PostgreSQL / Neon), інтеграція з **АБІС UniLib (Firebird)**, Cloudinary та Swagger OpenAPI (`/api/docs`).
- **`migration/`** — скрипти імпорту архівних публікацій та медіа.
- **`server_old/`** — заморожений архівний прототип (не модифікується).

---

## Локальний запуск без Docker (режим розробки)

Потрібен **Node.js 24.x LTS**:

1. **Backend (`/server`):**
   ```powershell
   cd server
   Copy-Item .example.env .env   # заповніть DATABASE_URL, DIRECT_URL, JWT_SECRET, UNILIB_*
   npm install
   npx prisma migrate deploy
   npm run start:dev
   ```
2. **Frontend (`/client`):**
   ```powershell
   cd client
   Copy-Item .example.env .env.local   # BACKEND_API_URL=http://localhost:5000 та JWT_SECRET
   npm install
   npm run dev
   ```
   Портал відкриється на `http://localhost:3000`, Swagger API — на `http://localhost:5000/api/docs`.

---

## Локальний запуск у Docker Compose (повний стек)

Стек `docker-compose.yml` об'єднує **4 сервіси** в одній ізольованій мережі (`postgres` на PostgreSQL 18, `firebird` під профілем, `server`, `client`) і не впливає на поточний деплой на Vercel + Neon.

### 1. Підготовка змінних оточення
1. Переконайтеся, що запущений **Docker Desktop**.
2. Скопіюйте шаблон у кореневий `.env` (він у `.gitignore`) та заповніть паролі й локальні шляхи:
   ```powershell
   Copy-Item .example.docker.env .env
   ```
   Основні змінні для локального тестування UniLib:
   - `UNILIB_DSN=firebird:dbname=firebird/3050:/var/lib/firebird/data/libreal.fdb;charset=utf8`
   - `UNILIB_DB_HOST_DIR=C:/path/to/unilib/db` *(папка з `libreal.fdb`)*
   - `UNILIB_BOOKS_HOST_DIR=C:/path/to/unilib/ftp/books` *(папка PDF електронної бібліотеки)*

### 2. Перший запуск та ініціалізація чистої БД PostgreSQL
```powershell
docker compose --profile firebird up -d --build
docker compose --profile firebird ps
docker compose exec server npx prisma migrate deploy
docker compose exec server npm run seed:admin
```
* *(Опційно) Перенесення існуючих даних із Neon PostgreSQL у локальний контейнер `postgres` (PostgreSQL 18, усередині контейнера без збереження дампу на диск і без проблем із кодуванням PowerShell):*
  ```powershell
  $NEON_URL = Read-Host "Вставте DIRECT_URL від Neon"
  $cmd = 'set -e; trap "rm -f /tmp/neon_backup.sql" EXIT; PGSSLROOTCERT=system pg_dump "$NEON_URL" --no-owner --no-acl -f /tmp/neon_backup.sql; psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"; psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /tmp/neon_backup.sql > /dev/null'
  docker compose stop server
  docker compose exec -T -e "NEON_URL=$NEON_URL" postgres sh -c $cmd
  Remove-Variable NEON_URL
  docker compose start server
  docker compose exec server npx prisma migrate deploy
  ```

### 3. Перевірка та щоденні команди
- Сайт: `http://localhost:3000`
- Електронний каталог: `http://localhost:3000/e-catalog`
- API Healthcheck & Swagger: `http://localhost:5000/api/health`, `http://localhost:5000/api/docs`

```powershell
# --- Режим щоденної локальної розробки (HMR у терміналах) ---
# Запустити лише бази даних (Postgres + Firebird), без контейнерів client і server
docker compose --profile firebird up -d postgres firebird

# Якщо client/server раніше були запущені в Docker — зупинити лише їх, щоб звільнити порти 3000 та 5000
docker compose stop client server

# --- Перевірка повної збірки в Docker (перед push у репозиторій) ---
# Переконайтеся, що локальні `npm run dev` і `npm run start:dev` у терміналах зупинені!

# Перезібрати лише змінений client або server без перезапуску баз даних
docker compose up -d --build --no-deps client
docker compose up -d --build --no-deps server

# Повністю перезібрати й перестворити всі контейнери (server, client, postgres, firebird)
# Безпечно для даних: volume `pgdata` (PostgreSQL) та `./unilib_db` (Firebird) НЕ очищаються
docker compose --profile firebird up -d --build --force-recreate

# --- Логи та керування стеком ---
docker compose --profile firebird logs -f server
docker compose --profile firebird logs -f client

# Зупинити всі контейнери (дані PostgreSQL у volume pgdata та база Firebird зберігаються;
# НІКОЛИ не додавайте прапорець `-v`, щоб не видалити volume бази даних)
docker compose --profile firebird down

# Запустити знову без перезбірки
docker compose --profile firebird up -d
```

---

## Розгортання на VPS (TheHost / Ubuntu + ISPmanager Nginx + SSL)

### Режим підключення до UniLib на сервері
- **Поряд із живим системним Firebird бібліотекарів (рекомендовано):** запускайте Compose **без** `--profile firebird`, щоб не запускати другий сервер Firebird поверх одного файлу `libreal.fdb`. У `.env` задайте:
  ```env
  UNILIB_DSN=firebird:dbname=host.docker.internal/3050:unilib;charset=utf8
  UNILIB_BOOKS_HOST_DIR=/unilib/ftp/books
  ```
- **Окремий чистий VPS із копією бази:** запускайте з `--profile firebird` та `UNILIB_DSN=firebird:dbname=firebird/3050:/var/lib/firebird/data/libreal.fdb;charset=utf8`.

### Двоконтурна схема середовищ (`dev` → Stage, `main` → Production)
1. **Stage (`stage.library.lg.ua` із гілки `dev`):**
   - Розмістіть у окремій директорії (наприклад `/opt/luhansk-library/stage/`), задайте в `.env` окремі локальні порти (`CLIENT_PORT=3100`, `SERVER_PORT=5100`, `POSTGRES_HOST_PORT=5433`), `PUBLIC_SITE_URL=https://stage.library.lg.ua`.
   - Увімкніть проксування Nginx в ISPmanager (`proxy_pass http://127.0.0.1:3100;`) + Let's Encrypt SSL.
2. **Production (`library.lg.ua` із гілки `main`):**
   - Розмістіть у `/opt/luhansk-library/prod/` зі своїм `.env` (`CLIENT_PORT=3000`, `SERVER_PORT=5000`, `PUBLIC_SITE_URL=https://library.lg.ua`), виконайте `npx prisma migrate deploy` та `npm run seed:admin`.
   - Перемкніть домен в ISPmanager на `http://127.0.0.1:3000`.
3. **Щоденний автобекап PostgreSQL (cron на VPS):**
   ```bash
   0 3 * * * docker compose -f /opt/luhansk-library/prod/docker-compose.yml exec -T postgres pg_dump -U postgres luhansk_library | gzip > /var/backups/luhansk_pg_$(date +\%F).sql.gz
   ```

---

## Стратегія гілок Git та процес релізу

У проєкті використовується сувора двоступенева модель гілок **`* -> dev -> main`**:

```mermaid
flowchart LR
  Task["feature/*, fix/*, refactor/*, docs/*"] -->|"Pull Request / Merge"| Dev["dev (Stage / Інтеграція)"]
  Dev -->|"Pull Request (тільки dev)"| Main["main (Production)"]
```

### Правила роботи з гілками

1. **`main` (Production):**
   - Стабільна виробнича гілка.
   - Прямі коміти в `main` заборонені.
   - **Вливати (merge / PR) у гілку `main` дозволено виключно з гілки `dev`.**
2. **`dev` (Stage / Інтеграція):**
   - Базова гілка розробки та тестового середовища (staging).
   - Усі нові робочі гілки створюються **від `dev`**.
   - У гілку `dev` дозволено вливати будь-які робочі гілки (`feature/*`, `fix/*`, `refactor/*`, `chore/*`, `docs/*`) залежно від потреби та задачі.
3. **Назви робочих гілок та коміт-повідомлень:**
   - Гілки: `<type>/<task_id>` або `<type>/<short-name>` (наприклад, `feature/14146`, `fix/catalog-filter`).
   - Повідомлення коміту — **один рядок** у форматі:
     ```text
     <type>/<task_id> <short lowercase description>
     ```
     Приклад: `feature/14146 add docker compose stack`
