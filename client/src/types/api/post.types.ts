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

export const FEED_CATEGORIES: readonly PostCategory[] = [
  'news',
  'recommends',
  'analitics',
  'nonstopleaning',
] as const;

export const STATIC_PAGE_CATEGORIES: readonly PostCategory[] = [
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
] as const;

export const POST_CATEGORY_LABELS: Record<PostCategory, string> = {
  news: 'Новини',
  recommends: 'Пропонуємо',
  analitics: 'Аналітичні матеріали',
  nonstopleaning: 'Безперервна освіта',
  about: 'Про бібліотеку',
  contacts: 'Контакти',
  history: 'Історія',
  laws: 'Законодавство',
  luglibs: 'Бібліотеки Луганщини',
  lula: 'Луганське відділення УБА',
  methods: 'Методичні матеріали',
  partners: 'Партнери',
  profcas: 'Професійні кейси',
  projects: 'Проєкти',
  pubs: 'Видання бібліотеки',
  reports: 'Звіти',
  services: 'Послуги',
  trains: 'Тренінги',
  becas: 'Архів: becas',
  give: 'Архів: give',
  test: 'Архів: test',
};

export const POST_STATUS = {
  draft: 'draft',
  published: 'published',
  archived: 'archived',
} as const;
export type PostStatus = (typeof POST_STATUS)[keyof typeof POST_STATUS];

export const ADMIN_POST_STATUS_FILTER = {
  all: 'all',
  ...POST_STATUS,
  scheduled: 'scheduled',
} as const;
export type AdminPostStatusFilter =
  (typeof ADMIN_POST_STATUS_FILTER)[keyof typeof ADMIN_POST_STATUS_FILTER];

export const ADMIN_POST_STATUS_FILTERS: readonly AdminPostStatusFilter[] = [
  ADMIN_POST_STATUS_FILTER.all,
  ADMIN_POST_STATUS_FILTER.published,
  ADMIN_POST_STATUS_FILTER.scheduled,
  ADMIN_POST_STATUS_FILTER.draft,
  ADMIN_POST_STATUS_FILTER.archived,
];

export const ADMIN_POST_STATUS_LABELS: Record<AdminPostStatusFilter, string> = {
  [ADMIN_POST_STATUS_FILTER.all]: 'Усі статуси',
  [ADMIN_POST_STATUS_FILTER.published]: 'Опубліковані',
  [ADMIN_POST_STATUS_FILTER.scheduled]: 'Заплановані',
  [ADMIN_POST_STATUS_FILTER.draft]: 'Чернетки',
  [ADMIN_POST_STATUS_FILTER.archived]: 'Архів',
};

export const isAdminPostStatusFilter = (
  value: string,
): value is AdminPostStatusFilter =>
  (ADMIN_POST_STATUS_FILTERS as readonly string[]).includes(value);
export type PostContentFormat = 'legacy_html' | 'tiptap_json';
export type CoverMode = 'none' | 'image' | 'slider';
export type SliderEffect = 'slide' | 'fade' | 'coverflow' | 'cards';
export type BlockAnimationPreset =
  | 'none'
  | 'fade-up'
  | 'fade-in'
  | 'slide-left'
  | 'scale-in';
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

export interface LinkPreviewData {
  url: string;
  title: string;
  description: string;
  image: string;
  siteName: string;
}

export const POST_FONT_OPTIONS: ReadonlyArray<{
  label: string;
  value: string;
}> = [
  { label: 'Стандартний', value: '' },
  { label: 'Inter (Сучасний без засічок)', value: 'var(--font-inter), sans-serif' },
  { label: 'Merriweather (Із засічками)', value: 'var(--font-serif), Georgia, serif' },
  { label: 'Georgia (Класичний)', value: 'Georgia, serif' },
  { label: 'Tahoma', value: 'Tahoma, Verdana, sans-serif' },
  { label: 'JetBrains Mono (Моноширинний)', value: 'var(--font-mono), monospace' },
];

export const POST_FONT_SIZES: readonly string[] = [
  '12px',
  '14px',
  '16px',
  '18px',
  '20px',
  '24px',
  '28px',
  '32px',
  '40px',
];

export const SLIDER_EFFECT_OPTIONS: ReadonlyArray<{
  value: SliderEffect;
  label: string;
}> = [
  { value: 'slide', label: 'Звичайне гортання (Slide)' },
  { value: 'fade', label: 'Плавне згасання (Fade)' },
  { value: 'coverflow', label: '3D Coverflow' },
  { value: 'cards', label: 'Стос карток (Cards)' },
];

export const BLOCK_ANIMATION_OPTIONS: ReadonlyArray<{
  value: BlockAnimationPreset;
  label: string;
}> = [
  { value: 'none', label: 'Без анімації' },
  { value: 'fade-up', label: 'Поява знизу вгору (Fade Up)' },
  { value: 'fade-in', label: 'Плавна поява (Fade In)' },
  { value: 'slide-left', label: 'Виїзд справа наліво (Slide)' },
  { value: 'scale-in', label: 'Плавне збільшення (Scale In)' },
];

/**
 * Пост у тому вигляді, в якому його віддає NestJS + Prisma.
 */
export interface IPost {
  id: number;
  slug?: string | null;
  title: string;
  shortDescription: string;
  content: string;
  contentFormat?: PostContentFormat;
  contentJson?: TiptapDoc | null;
  imageUrl: string;
  coverConfig?: PostCoverConfig | null;
  category: PostCategory;
  lang: PostLang;
  status?: PostStatus;
  showOnHome?: boolean;
  viewsCount: number;
  tags: string[];
  author: string;
  authorId?: number | null;
  publishedAt?: string | null;
  /** JSON віддає DateTime рядком ISO-8601. */
  createdAt: string;
  updatedAt: string;
  oldId: number | null;
  /** Сирий рядок старої MySQL-бази, який зберіг сід. Читати не потрібно. */
  originalData?: unknown;
}

/**
 * Канонічна адреса поста: нові пости використовують SEO slug (або id),
 * архівні записи зберігають свої старі ID для сумісності зовнішніх посилань.
 */
export const getPostUrl = (
  post: Pick<IPost, 'id' | 'oldId' | 'slug'>,
): string => `/article/${post.slug || post.oldId || post.id}`;

export const isCloudinaryUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    return parsed.hostname === 'res.cloudinary.com';
  } catch {
    return false;
  }
};
