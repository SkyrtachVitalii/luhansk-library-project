import { cache } from 'react';
import {
  DEFAULT_POST_LANG,
  IPost,
  PostCategory,
  PostLang,
  PostsResponse,
} from '@/types';
import { BACKEND_URL, FETCH_TIMEOUT_MS } from './config';

/**
 * Скільки секунд Next тримає відповідь бекенду. Кожен промах кешу будить
 * приспаний compute Neon, а на безкоштовному плані години обмежені — довгий
 * revalidate економить саме їх.
 */
const REVALIDATE = {
  /** Архівні сторінки не змінювались з часів старого сайту. */
  archive: 60 * 60 * 24,
  /** Списки (новини, пропонуємо, аналітика) поповнюються через адмінку. */
  list: 60 * 60,
} as const;

/**
 * У `next dev` самі сторінки не кешуються, але кеш fetch-ів живе в
 * .next/cache/fetch-cache і переживає перезапуск. З добовим revalidate правки
 * в базі локально не було б видно до наступного дня, тож у розробці кеш
 * обходимо: краще зайвий запит до Neon, ніж полювання на привида.
 */
const isDevelopment = process.env.NODE_ENV === 'development';

/**
 * Теги дозволяють точкову інвалідацію з адмінки:
 * `revalidateTag('posts:news')` після створення новини замість скидання кешу
 * всього сайту. `posts` лишається загальним аварійним вимикачем.
 */
const tagsFor = (category?: PostCategory): string[] =>
  category ? ['posts', `posts:${category}`] : ['posts'];

/**
 * Таймаут лишається і в кешованому режимі: холодний старт Neon плюс запуск
 * функції бекенду не мають підвісити рендер назавжди.
 *
 * Побічний ефект — `signal` вимикає вбудовану мемоізацію fetch-а в Next, тому
 * дедуплікацію між `generateMetadata` і тілом сторінки робимо самі через
 * React `cache()`. Через це всі кешовані функції нижче приймають лише
 * примітиви: `cache()` порівнює аргументи через ===, і об'єктний літерал
 * ніколи не дав би влучення.
 */
const requestInit = (
  revalidate: number,
  category?: PostCategory,
): RequestInit => ({
  signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  ...(isDevelopment
    ? { cache: 'no-store' as RequestCache }
    : { next: { revalidate, tags: tagsFor(category) } }),
});

export interface PostsQuery {
  category?: PostCategory;
  lang?: PostLang;
  page?: number;
  limit?: number;
}

const buildUrl = ({
  category,
  lang,
  page = 1,
  limit = 20,
}: PostsQuery): string => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (category) params.set('category', category);
  if (lang) params.set('lang', lang);

  return `${BACKEND_URL}/api/posts?${params.toString()}`;
};

/**
 * Базовий запит списку. Кидає виняток — сторінка сама вирішує, показати
 * error.tsx чи заглушку.
 */
const fetchList = cache(
  async (
    url: string,
    revalidate: number,
    category?: PostCategory,
  ): Promise<PostsResponse> => {
    const res = await fetch(url, requestInit(revalidate, category));

    if (!res.ok) {
      throw new Error(
        `Failed to fetch posts (${category ?? 'all'}): ${res.status} ${res.statusText}`,
      );
    }

    return res.json() as Promise<PostsResponse>;
  },
);

/**
 * Той самий запит, але терпимий до збоїв: повертає `null` замість винятку.
 * Потрібен там, де недоступний бекенд не має валити складання — сторінка
 * покаже заглушку й наповниться на наступній ревалідації.
 */
const fetchListSafe = cache(
  async (
    url: string,
    revalidate: number,
    category?: PostCategory,
  ): Promise<PostsResponse | null> => {
    try {
      const res = await fetch(url, requestInit(revalidate, category));
      if (!res.ok) return null;
      return (await res.json()) as PostsResponse;
    } catch (error) {
      console.error(`Failed to fetch posts (${category ?? 'all'}):`, error);
      return null;
    }
  },
);

export const postsServerApi = {
  /**
   * Список постів категорії з пагінацією — сторінки «Пропонуємо», аналітики
   * та безперервної освіти.
   */
  getList: (query: PostsQuery): Promise<PostsResponse> =>
    fetchList(buildUrl(query), REVALIDATE.list, query.category),

  /**
   * Останні пости поточної мови без фільтра за категорією — для головної.
   *
   * Терпимий до збоїв, на відміну від `getList`: стрічка новин це лише частина
   * головної, і недоступний бекенд не повинен ні валити складання, ні
   * підміняти всю сторінку помилкою. Порожній список PostList покаже сам.
   */
  getLatest: async (limit: number): Promise<IPost[]> => {
    const payload = await fetchListSafe(
      buildUrl({ page: 1, limit, lang: DEFAULT_POST_LANG }),
      REVALIDATE.list,
    );

    return payload?.data ?? [];
  },

  /**
   * Єдиний пост, який є вмістом статичної сторінки («Про бібліотеку»,
   * «Історія», «Контакти» тощо): у таких категоріях рівно один запис на мову.
   */
  getPageContent: async (
    category: PostCategory,
    lang: PostLang = DEFAULT_POST_LANG,
  ): Promise<IPost | null> => {
    const payload = await fetchListSafe(
      buildUrl({ category, lang, page: 1, limit: 1 }),
      REVALIDATE.archive,
      category,
    );

    return payload?.data[0] ?? null;
  },

  /** Отримати конкретний пост за старим ID */
  getPost: cache(async (oldId: string): Promise<IPost | null> => {
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/posts/old/${oldId}`,
        requestInit(REVALIDATE.archive),
      );

      if (!res.ok) return null;
      return (await res.json()) as IPost;
    } catch (error) {
      console.error('Fetch error:', error);
      return null;
    }
  }),
};
