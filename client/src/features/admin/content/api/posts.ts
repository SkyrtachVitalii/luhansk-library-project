import { fetchApi } from '@/api/config';
import {
  IPost,
  LinkPreviewData,
  PostCategory,
  PostContentFormat,
  PostCoverConfig,
  PostLang,
  PostStatus,
  TiptapDoc,
} from '@/types';

export interface SavePostPayload {
  title: string;
  slug?: string;
  shortDescription?: string;
  content?: string;
  contentFormat?: PostContentFormat;
  contentJson?: TiptapDoc;
  imageUrl?: string;
  coverConfig?: PostCoverConfig;
  category: PostCategory;
  lang: PostLang;
  author?: string;
  tags?: string[];
  status?: PostStatus;
  showOnHome?: boolean;
  publishedAt?: string | null;
}

export type UpdatePostPayload = Partial<SavePostPayload>;

export interface UploadMediaResponse {
  message: string;
  url: string;
  public_id: string;
}

export const adminPostsApi = {
  createPost: (payload: SavePostPayload): Promise<IPost> =>
    fetchApi<IPost>('/api/admin/posts', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify(payload),
    }),

  updatePost: (id: number, payload: UpdatePostPayload): Promise<IPost> =>
    fetchApi<IPost>(`/api/admin/posts/${id}`, {
      method: 'PATCH',
      credentials: 'include',
      body: JSON.stringify(payload),
    }),

  deletePost: (
    id: number,
  ): Promise<{ message: string; deletedId: number }> =>
    fetchApi<{ message: string; deletedId: number }>(
      `/api/admin/posts/${id}`,
      {
        method: 'DELETE',
        credentials: 'include',
      },
    ),

  uploadMedia: async (file: File): Promise<UploadMediaResponse> => {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/upload', {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });

    if (!res.ok) {
      let message = `Помилка завантаження (${res.status})`;
      try {
        const err = (await res.json()) as { message?: string | string[] };
        if (Array.isArray(err.message)) {
          message = err.message.join(', ');
        } else if (err.message) {
          message = err.message;
        }
      } catch {
        // Ignore invalid JSON error body
      }
      throw new Error(message);
    }

    return (await res.json()) as UploadMediaResponse;
  },

  fetchLinkPreview: (url: string): Promise<LinkPreviewData> =>
    fetchApi<LinkPreviewData>('/api/posts/link-preview', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ url }),
    }),
};
