# Вебпортал ЛОУНБ (`luhansk-library`)

Монорепозиторій вебпорталу Луганської обласної універсальної наукової бібліотеки (**v1.0**).

## Структура модулів

- **[`client/`](./client/README.md)** — фронтенд на **Next.js 16.5** (App Router), **React 19.3**, **TypeScript**, **Zod v4 + React Hook Form**, `@base-ui/react`, Tailwind CSS та SCSS Modules.
- **[`server/`](./server/README.md)** — бекенд на **NestJS 11**, **Prisma 7** (PostgreSQL / Neon), інтеграція з **АБІС UniLib (Firebird)**, Cloudinary та Swagger OpenAPI (`/api/docs`).
- **`migration/`** — скрипти імпорту архівних публікацій та медіа.
- **`server_old/`** — заморожений архівний прототип (не модифікується).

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
