import { cache } from 'react';
import { connection } from 'next/server';
import {
  DEFAULT_POST_LANG,
  IPost,
  PostCategory,
  PostLang,
  PostsResponse,
} from '@/types';
import { BACKEND_URL, FETCH_TIMEOUT_MS } from './config';

const REVALIDATE = {
  archive: 60 * 60 * 24,
  list: 60 * 5,
  post: 60 * 5,
} as const;

const isDevelopment = process.env.NODE_ENV === 'development';

const tagsFor = (
  category?: PostCategory,
  tag?: string,
  extraTags: string[] = [],
): string[] => {
  const tags = ['posts', ...extraTags];
  if (category) tags.push(`posts:${category}`);
  if (tag) tags.push(`posts:tag:${tag}`);
  return tags;
};

const requestInit = (
  revalidate: number,
  category?: PostCategory,
  tag?: string,
  extraTags: string[] = [],
): RequestInit => ({
  signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  ...(isDevelopment
    ? { cache: 'no-store' as RequestCache }
    : { next: { revalidate, tags: tagsFor(category, tag, extraTags) } }),
});

export interface PostsQuery {
  category?: PostCategory;
  lang?: PostLang;
  page?: number;
  limit?: number;
  tag?: string;
  search?: string;
  homeOnly?: boolean;
}

const buildUrl = ({
  category,
  lang,
  page = 1,
  limit = 20,
  tag,
  search,
  homeOnly,
}: PostsQuery): string => {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (category) params.set('category', category);
  if (lang) params.set('lang', lang);
  if (tag) params.set('tag', tag);
  if (search) params.set('search', search);
  if (homeOnly) params.set('homeOnly', 'true');

  return `${BACKEND_URL}/api/posts?${params.toString()}`;
};

const fetchList = cache(
  async (
    url: string,
    revalidate: number,
    category?: PostCategory,
    tag?: string,
  ): Promise<PostsResponse> => {
    const res = await fetch(url, requestInit(revalidate, category, tag));

    if (!res.ok) {
      throw new Error(
        `Failed to fetch posts (${category ?? tag ?? 'all'}): ${res.status} ${res.statusText}`,
      );
    }

    return res.json() as Promise<PostsResponse>;
  },
);

const fetchListSafe = cache(
  async (
    url: string,
    revalidate: number,
    category?: PostCategory,
    tag?: string,
  ): Promise<PostsResponse | null> => {
    let payload: PostsResponse | null = null;
    try {
      const res = await fetch(url, requestInit(revalidate, category, tag));
      if (res.ok) {
        payload = (await res.json()) as PostsResponse;
      }
    } catch (error) {
      console.error(`Failed to fetch posts (${category ?? tag ?? 'all'}):`, error);
    }

    // Поза try/catch: Next.js кидає спеціальний сигнал динамічного рендеру під час офлайн-збірки Docker.
    if (!payload || payload.data.length === 0) {
      await connection();
    }

    return payload;
  },
);

export const postsServerApi = {
  getList: (query: PostsQuery): Promise<PostsResponse> =>
    fetchList(buildUrl(query), REVALIDATE.list, query.category, query.tag),

  getByTag: (
    tag: string,
    page = 1,
    limit = 20,
    lang: PostLang = DEFAULT_POST_LANG,
  ): Promise<PostsResponse> =>
    fetchList(
      buildUrl({ tag, page, limit, lang }),
      REVALIDATE.list,
      undefined,
      tag,
    ),

  getLatest: async (limit: number): Promise<IPost[]> => {
    const payload = await fetchListSafe(
      buildUrl({ page: 1, limit, lang: DEFAULT_POST_LANG, homeOnly: true }),
      REVALIDATE.list,
    );

    return payload?.data ?? [];
  },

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

  /** Отримати опублікований пост за slug, oldId або id */
  getPost: cache(async (slugOrId: string): Promise<IPost | null> => {
    try {
      const res = await fetch(
        `${BACKEND_URL}/api/posts/by-slug/${encodeURIComponent(slugOrId)}`,
        requestInit(REVALIDATE.post, undefined, undefined, [`post:${slugOrId}`]),
      );

      if (!res.ok) return null;
      return (await res.json()) as IPost;
    } catch (error) {
      console.error('Fetch error:', error);
      return null;
    }
  }),
};
