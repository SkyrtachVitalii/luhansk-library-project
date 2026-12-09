# Catalog Module (`src/catalog/`)

Модуль інтеграції NestJS із базою даних АБІС **UniLib (Firebird)** для публічного електронного каталогу, завантаження електронних ресурсів (`856` / `l-ftp`) та діагностики стану бази для персоналу.

## Структура файлів

- `catalog.types.ts` — суворі TypeScript-інтерфейси конфігурації, UNIMARC/UNF метаданих, результатів пошуку, карток, примірників та діагностики.
- `unilib-dsn.ts` — парсер змінних оточення (`UNILIB_DSN`, `UNILIB_USER_NAME`, `UNILIB_PASSWORD`, `UNILIB_BOOKS_DIR`, `UNILIB_WRITE_STATS`, `UNILIB_TIMEOUT_MS`).
- `unilib-client.service.ts` — відмовостійкий клієнт `node-firebird` (ліниве підключення на запит, читання BLOB-полів, нормалізація ключів, гарантований `detach()` і таймаути; без підключення під час `onModuleInit`).
- `unilib-unf.service.ts` — типізований параметризований компілятор UNIMARC/UNF пошукових запитів (`UNF_1`, `OPTIONS 200..299`, `INVTYPES_52`) з перевіркою SQL-ідентифікаторів білим списком.
- `unilib-files.service.ts` — отримання електронних документів (`856f` / `l-ftp`) із локального каталогу `UNILIB_BOOKS_DIR` або через `basic-ftp` із налаштувань `OPTIONS (RECNO = 5)`.
- `catalog.service.ts` — конфігурація форми (з фолбеком при недоступному Firebird та українізацією лейблів), пошук, детальна картка з наявністю примірників (`LOCATIONS_23` / `ORG_TREE_41` / `ASERVICE_13`), батч-вибірка «Відібране», експорт у `.doc`, статистика `DESCRIP_2` та очищення кешу.
- `catalog.controller.ts` — REST API `/api/catalog/*` зі Swagger-анотаціями, `OptionalAuthGuard`, `AuthGuard`, `RolesGuard` та `@Throttle`.
- `dto/` — валідовані DTO (`CatalogSearchDto`, `CatalogIdsDto`, Swagger DTO).
