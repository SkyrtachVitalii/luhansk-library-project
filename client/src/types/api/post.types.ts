/**
 * Мови контенту. Архів приніс лише `uk` (788 постів) і `en` (13), але перелік
 * свідомо оформлений масивом-константою: коли додасться третя мова, змінити
 * треба буде рівно один рядок, а всі перемикачі та валідації підхоплять її самі.
 */
export const POST_LANGS = ['uk', 'en'] as const;
export type PostLang = (typeof POST_LANGS)[number];

export const DEFAULT_POST_LANG: PostLang = 'uk';

export const isPostLang = (value: string): value is PostLang =>
  (POST_LANGS as readonly string[]).includes(value);

/**
 * Категорії дослівно відповідають колонці `menu` старої MySQL-бази — саме її
 * сід переніс у `Post.category`. Перелік закритий: усі 801 архівний пост уже
 * імпортовано, нові значення з'являться лише разом з новими сторінками сайту.
 *
 * `becas`, `give` і `test` не мають власних сторінок на новому сайті, але
 * лежать у базі, тому присутні тут — інакше типи брехали б про вміст таблиці.
 */
export const POST_CATEGORIES = [
  'about',
  'analitics',
  'becas',
  'contacts',
  'give',
  'history',
  'laws',
  'luglibs',
  'lula',
  'methods',
  'news',
  'nonstopleaning',
  'partners',
  'profcas',
  'projects',
  'pubs',
  'recommends',
  'reports',
  'services',
  'test',
  'trains',
] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

/**
 * Пост у тому вигляді, в якому його віддає NestJS + Prisma.
 *
 * `id` — це `Int` з Postgres, а не колишній монговський `_id`. `oldId`
 * nullable: він є в усіх архівних записів, але не буде в постів, створених
 * через адмінку.
 */
export interface IPost {
  id: number;
  title: string;
  shortDescription: string;
  content: string;
  imageUrl: string;
  category: PostCategory;
  lang: PostLang;
  viewsCount: number;
  tags: string[];
  author: string;
  /** JSON віддає DateTime рядком ISO-8601. */
  createdAt: string;
  updatedAt: string;
  oldId: number | null;
  /** Сирий рядок старої MySQL-бази, який зберіг сід. Читати не потрібно. */
  originalData?: unknown;
}

/**
 * Канонічна адреса поста. Архівні записи лишаються на своїх старих ID, щоб не
 * побити зовнішні посилання й індексацію, решта — на первинному ключі.
 */
export const getPostUrl = (post: Pick<IPost, 'id' | 'oldId'>): string =>
  `/article/${post.oldId ?? post.id}`;
