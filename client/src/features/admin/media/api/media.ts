import { fetchApi } from '@/api/config';
import {
  IMediaAsset,
  MediaFilterType,
  MediaSyncResponse,
  MediaUsagePost,
  MediaUsageResponse,
  PaginatedMediaResponse,
} from '@/types';

export class MediaInUseError extends Error {
  readonly usedInPosts: MediaUsagePost[];

  constructor(message: string, usedInPosts: MediaUsagePost[]) {
    super(message);
    this.name = 'MediaInUseError';
    this.usedInPosts = usedInPosts;
  }
}

export interface MediaQueryParams {
  page?: number;
  limit?: number;
  type?: MediaFilterType;
  folder?: string;
  search?: string;
}

export const adminMediaApi = {
  getMedia: (params: MediaQueryParams = {}): Promise<PaginatedMediaResponse> => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.type && params.type !== 'all') qs.set('type', params.type);
    if (params.folder) qs.set('folder', params.folder);
    if (params.search?.trim()) qs.set('search', params.search.trim());
    const queryStr = qs.toString();

    return fetchApi<PaginatedMediaResponse>(
      queryStr ? `/api/media?${queryStr}` : '/api/media',
      { credentials: 'include' },
    );
  },

  uploadMediaAsset: async (
    file: File,
    options: { folder?: string; alt?: string } = {},
  ): Promise<IMediaAsset> => {
    const formData = new FormData();
    formData.append('file', file);
    if (options.folder) formData.append('folder', options.folder);
    if (options.alt) formData.append('alt', options.alt);

    const res = await fetch('/api/media/upload', {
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
        // Ignore parse error
      }
      throw new Error(message);
    }

    return (await res.json()) as IMediaAsset;
  },

  getMediaUsage: (id: number): Promise<MediaUsageResponse> =>
    fetchApi<MediaUsageResponse>(`/api/media/${id}/usage`, {
      credentials: 'include',
    }),

  deleteMedia: async (
    id: number,
    force = false,
  ): Promise<{ message: string; deletedId: number; publicId: string }> => {
    const endpoint = force ? `/api/media/${id}?force=true` : `/api/media/${id}`;
    const res = await fetch(endpoint, {
      method: 'DELETE',
      credentials: 'include',
    });

    if (res.status === 409) {
      const data = (await res.json()) as {
        message?: string;
        usedInPosts?: MediaUsagePost[];
      };
      throw new MediaInUseError(
        data.message || 'Файл використовується в публікаціях.',
        data.usedInPosts ?? [],
      );
    }

    if (!res.ok) {
      let message = `Помилка видалення (${res.status})`;
      try {
        const err = (await res.json()) as { message?: string };
        if (err.message) message = err.message;
      } catch {
        // Ignore parse error
      }
      throw new Error(message);
    }

    return (await res.json()) as {
      message: string;
      deletedId: number;
      publicId: string;
    };
  },

  syncCloudinary: (prefix?: string): Promise<MediaSyncResponse> => {
    const qs = prefix?.trim()
      ? `?prefix=${encodeURIComponent(prefix.trim())}`
      : '';
    return fetchApi<MediaSyncResponse>(`/api/media/sync${qs}`, {
      method: 'POST',
      credentials: 'include',
    });
  },
};
