# Електронний каталог (`client/src/features/catalog`)

Клієнтський модуль електронного каталогу ЛОУНБ (інтеграція з АБІС **UniLib** через NestJS `/api/catalog/*`), побудований на **Zod v4** + **React Hook Form** + гібридних UI-примітивах (`components/ui/`) із підтримкою адаптивності до `360px`, світлої/темної/сірої тем і масштабування тексту.

## Структура

- `constants/catalog-defaults.ts` — фолбек-перелік 11 пошукових полів (українські лейбли, включно з `Місце роботи автора`), види ресурсів, фонди, посилання «Читацький запит» і повний текст «Правила пошуку».
- `schemas/catalog-search.schema.ts` — Zod v4 схеми валідації форми (підтримка `*`, заборона порожнього пошуку, перевірка року та ISBN/ISSN), runtime-валідація відповідей API та парсинг/серіалізація URL query-параметрів.
- `types/catalog.types.ts` — TypeScript-типи каталогу (виведені з Zod та синхронізовані з серверним DTO).
- `api/catalog.ts`, `api/catalog.server.ts` — клієнтські та серверні запити до `/api/catalog/*`.
- `hooks/useSelectedRecords.ts` — `localStorage`-хук для вкладки «Відібране» (до 100 записів).
- `components/`:
  - `CatalogWorkspace.tsx` — головний координатор вкладок «Пошук» / «Відібране», URL-синхронізації та рольового стану (`authApi.me()`).
  - `CatalogSearchForm.tsx` — форма пошуку на `react-hook-form` + `zodResolver`.
  - `CatalogResultsList.tsx` — результати, сортування за 5 полями, пагінація (`Pagination.tsx`), завантаження електронних ресурсів (із перевіркою авторизації для `l-ftp`) та кнопка «Вибрати всі на сторінці» для персоналу.
  - `CatalogRecordModal.tsx` — модальне вікно детальної картки видання та наявності примірників.
  - `CatalogSelectedTab.tsx` — управління відібраними записами та експорт у `.doc`.
  - `CatalogStaffPanel.tsx` — статус підключення Firebird, лічильники фондів та оновлення кешу для `manager`/`admin`.
  - `CatalogSearchRules.tsx` — блок «Правила пошуку».
