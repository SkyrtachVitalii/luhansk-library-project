# TypeScript Interfaces & Types (`client/src/types`)

Папка містить централізовані оголошення інтерфейсів та типів TypeScript для всього клієнтського додатку.

---

## 📋 Огляд модулів типізації

| Файл | Опис типів |
| :--- | :--- |
| **`post.types.ts`** | **`IPost`**: пост з Prisma/Postgres (`id: number`, `oldId`, `lang`, `category`, `createdAt`). `getPostUrl()` будує канонічну адресу. **`PostLang`**, **`PostCategory`**: закриті переліки. |
| **`user.types.ts`** | **`IUser`**: користувач без `passwordHash` (`id: number`). **`tableUserData`**: рядок таблиці адмінки. **`SessionPayload`**: JWT (`userId: number`). **`UserRole`**: `"user" \| "manager" \| "admin"`. |
| **`layout.types.ts`** | Типи пропсів для макетів та компонентів навігації. |
| **`theme.types.ts`** | Типи для перемикання теми оформлення (`"light" \| "dark"`). |
| **`preloader.types.ts`** | Стейт та пропси анімованого прелоадера. |
| **`index.ts`** | Головна точка експорту найуживаніших інтерфейсів (`export * from './post.types'`, `export * from './user.types'`). |
