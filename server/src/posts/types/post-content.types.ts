import { PostStatus } from '@prisma/client';

export type CoverMode = 'none' | 'image' | 'slider';

export type SliderEffect = 'slide' | 'fade' | 'coverflow' | 'cards';

export type BlockAnimationPreset =
  'none' | 'fade-up' | 'fade-in' | 'slide-left' | 'scale-in';

export type CalloutVariant = 'info' | 'tip' | 'warning' | 'important';

export type CtaButtonVariant = 'primary' | 'secondary' | 'outline';

export interface PostSlide {
  url: string;
  alt?: string;
  caption?: string;
}

export interface PostCoverConfig {
  mode: CoverMode;
  imageUrl?: string;
  imageAlt?: string;
  slides?: PostSlide[];
  effect?: SliderEffect;
  autoplay?: boolean;
  autoplayDelayMs?: number;
  showInList?: boolean;
  showInPost?: boolean;
}

export interface TiptapMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  marks?: TiptapMark[];
  text?: string;
}

export interface TiptapDoc {
  type: 'doc';
  content?: TiptapNode[];
}

export const STATIC_PAGE_CATEGORIES: ReadonlySet<string> = new Set([
  'about',
  'contacts',
  'history',
  'laws',
  'luglibs',
  'lula',
  'methods',
  'partners',
  'profcas',
  'projects',
  'pubs',
  'reports',
  'services',
  'trains',
]);

export const ALLOWED_POST_LANGS = ['uk', 'en'] as const;

export const ADMIN_POST_STATUS_FILTER = {
  all: 'all',
  draft: PostStatus.draft,
  scheduled: 'scheduled',
  published: PostStatus.published,
  archived: PostStatus.archived,
} as const;

export type AdminPostStatusFilter =
  (typeof ADMIN_POST_STATUS_FILTER)[keyof typeof ADMIN_POST_STATUS_FILTER];

export const ADMIN_POST_STATUS_FILTERS: readonly AdminPostStatusFilter[] =
  Object.values(ADMIN_POST_STATUS_FILTER);

export const isAdminPostStatusFilter = (
  value: string,
): value is AdminPostStatusFilter =>
  (ADMIN_POST_STATUS_FILTERS as readonly string[]).includes(value);
