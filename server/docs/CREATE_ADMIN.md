# Створення головного адміністратора (`seed:admin`)

У `v1.0` публічна реєстрація (`POST /api/auth/register`) завжди присвоює роль `user`, а створення користувачів із роллю `admin` або `manager` через `POST /api/users` доступне лише чинному адміністратору.

Тому після розгортання чистої бази даних PostgreSQL (**Neon**) першого адміністратора потрібно створити через ідемпотентний скрипт [`prisma/seed-admin.ts`](../prisma/seed-admin.ts).

---

## Передумови

1. Node.js **24.x LTS** та встановлені залежності (`cd server && npm install`).
2. Застосовані міграції Prisma на цільовій БД:
   ```powershell
   cd server
   npx prisma migrate deploy
   ```
3. У локальному `server/.env` або в поточній сесії терміналу задано **`DIRECT_URL`** (прямий рядок підключення Neon **без** `-pooler`).

---

## Спосіб 1 (рекомендований): запуск `npm run seed:admin`

Передайте облікові дані тимчасово через змінні сесії терміналу — **не зберігайте пароль адміністратора у файлах репозиторію**.

### Windows PowerShell
```powershell
cd server
$env:ADMIN_EMAIL = "admin@library.lg.ua"
$env:ADMIN_PASSWORD = "ReplaceWithStrongPassword123!"
$env:ADMIN_FIRST_NAME = "Головний"
$env:ADMIN_LAST_NAME = "Адміністратор"

npm run seed:admin

# Очистити тимчасові змінні після виконання
Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_PASSWORD, Env:ADMIN_FIRST_NAME, Env:ADMIN_LAST_NAME
```

### Linux / macOS (Bash)
```bash
cd server
ADMIN_EMAIL="admin@library.lg.ua" \
ADMIN_PASSWORD="ReplaceWithStrongPassword123!" \
ADMIN_FIRST_NAME="Головний" \
ADMIN_LAST_NAME="Адміністратор" \
npm run seed:admin
```

### Як працює ідемпотентність
- Якщо користувача з `ADMIN_EMAIL` ще немає — створюється запис із роллю `admin` (email автоматично приводиться до нижнього регістру).
- Якщо користувач із таким `ADMIN_EMAIL` уже існує — його роль оновлюється до `admin`, а **пароль не перезаписується**.
- Щоб примусово скинути пароль існуючого адміністратора, додайте прапорець `--reset-password`:
  ```powershell
  npm run seed:admin -- --reset-password
  ```

---

## Спосіб 2 (резервний): підвищення ролі через Prisma Studio

Якщо адміністратор уже зареєструвався через форму `/register` як звичайний читач:

1. Запустіть:
   ```powershell
   cd server
   npx prisma studio
   ```
2. Відкрийте таблицю **`User`**, знайдіть потрібний запис за `email` і змініть поле **`role`** з `user` на `admin`.
3. Збережіть зміни та виконайте повторний вхід на сайті (щоб отримати новий JWT із роллю `admin`).

---

## Правила безпеки

- Використовуйте надійний унікальний пароль (мінімум 12+ символів).
- Сесія для `admin` і `manager` діє за замовчуванням **48 годин** (`JWT_EXPIRES_IN=48h`), після чого потрібен повторний вхід.
- Система блокує самозниження власної ролі адміна, самовидалення та видалення/пониження останнього адміністратора в БД.
- Ніколи не комітьте `ADMIN_PASSWORD`, `.env` чи реальні рядки підключення до Git.
