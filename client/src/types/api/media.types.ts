export type MediaResourceType = 'image' | 'raw';

export type MediaFilterType = 'all' | 'image' | 'pdf' | 'file';

export interface IMediaAsset {
  id: number;
  publicId: string;
  url: string;
  resourceType: MediaResourceType;
  mimeType: string;
  originalName: string;
  folder: string;
  bytes: number;
  width: number | null;
  height: number | null;
  alt: string | null;
  uploadedById: number | null;
  createdAt: string;
}

export interface MediaUsagePost {
  id: number;
  title: string;
  slug: string | null;
  oldId: number | null;
  status: string;
}

export interface MediaUsageResponse {
  assetId: number;
  url: string;
  usedInPosts: MediaUsagePost[];
}

export interface PaginatedMediaResponse {
  data: IMediaAsset[];
  currentPage: number;
  numberOfPages: number;
  totalItems: number;
  folders: string[];
}

export interface MediaSyncResponse {
  message: string;
  scanned: number;
  created: number;
  updated: number;
}

export const MEDIA_ACCEPTED_EXTENSIONS =
  'image/jpeg,image/png,image/webp,image/gif,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip';

export const MEDIA_FOLDER_PRESETS: ReadonlyArray<{
  value: string;
  label: string;
}> = [
  { value: 'luhansk_library_images', label: 'Загальна медіатека' },
  { value: 'news', label: 'Новини (news)' },
  { value: 'banners', label: 'Банери та слайдери (banners)' },
  { value: 'documents', label: 'Документи та PDF (documents)' },
];

export function getCloudinaryThumbnailUrl(url: string, width = 360): string {
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname !== 'res.cloudinary.com' ||
      !parsed.pathname.includes('/image/upload/')
    ) {
      return url;
    }
    return url.replace(
      '/image/upload/',
      `/image/upload/c_fill,w_${width},q_auto,f_auto/`,
    );
  } catch {
    return url;
  }
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}
