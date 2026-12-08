import { cookies } from 'next/headers';
import { BACKEND_URL, FETCH_TIMEOUT_MS } from '@/api/config';
import { AdminPostStatusFilter, IPost, PostsResponse } from '@/types';

export interface AdminPostsQuery {
  page?: number;
  limit?: number;
  category?: string;
  lang?: string;
  status?: AdminPostStatusFilter;
  search?: string;
  tag?: string;
}

export async function getAdminPosts(
  query: AdminPostsQuery = {},
): Promise<PostsResponse> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) {
      return { data: [], currentPage: 1, numberOfPages: 0, totalPosts: 0 };
    }

    const params = new URLSearchParams({
      page: String(query.page ?? 1),
      limit: String(query.limit ?? 20),
    });
    if (query.category) params.set('category', query.category);
    if (query.lang) params.set('lang', query.lang);
    if (query.status) params.set('status', query.status);
    if (query.search) params.set('search', query.search);
    if (query.tag) params.set('tag', query.tag);

    const res = await fetch(
      `${BACKEND_URL}/api/posts/admin?${params.toString()}`,
      {
        headers: {
          Cookie: `token=${token}`,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      },
    );

    if (!res.ok) {
      return { data: [], currentPage: 1, numberOfPages: 0, totalPosts: 0 };
    }

    return (await res.json()) as PostsResponse;
  } catch (error) {
    console.error('Error fetching admin posts:', error);
    return { data: [], currentPage: 1, numberOfPages: 0, totalPosts: 0 };
  }
}

export async function getAdminPostById(id: number): Promise<IPost | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('token')?.value;
    if (!token) return null;

    const res = await fetch(`${BACKEND_URL}/api/posts/admin/${id}`, {
      headers: {
        Cookie: `token=${token}`,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!res.ok) return null;
    return (await res.json()) as IPost;
  } catch (error) {
    console.error(`Error fetching admin post id=${id}:`, error);
    return null;
  }
}
