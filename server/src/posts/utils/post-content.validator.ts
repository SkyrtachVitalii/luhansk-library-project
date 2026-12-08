import { BadRequestException } from '@nestjs/common';
import {
  BlockAnimationPreset,
  CalloutVariant,
  CoverMode,
  CtaButtonVariant,
  PostCoverConfig,
  PostSlide,
  SliderEffect,
  TiptapDoc,
  TiptapMark,
  TiptapNode,
} from '../types/post-content.types';

const MAX_TREE_DEPTH = 20;
const MAX_TOTAL_NODES = 3000;
const MAX_SLIDES = 20;

const ALLOWED_NODE_TYPES: ReadonlySet<string> = new Set([
  'doc',
  'paragraph',
  'heading',
  'text',
  'hardBreak',
  'bulletList',
  'orderedList',
  'listItem',
  'taskList',
  'taskItem',
  'blockquote',
  'horizontalRule',
  'codeBlock',
  'table',
  'tableRow',
  'tableHeader',
  'tableCell',
  'image',
  'youtube',
  'inlineSlider',
  'linkPreview',
  'callout',
  'accordion',
  'ctaButton',
  'documentCard',
]);

const ALLOWED_MARK_TYPES: ReadonlySet<string> = new Set([
  'bold',
  'italic',
  'underline',
  'strike',
  'code',
  'link',
  'textStyle',
  'highlight',
]);

const ALLOWED_ANIMATIONS: ReadonlySet<BlockAnimationPreset> = new Set([
  'none',
  'fade-up',
  'fade-in',
  'slide-left',
  'scale-in',
]);

const ALLOWED_SLIDER_EFFECTS: ReadonlySet<SliderEffect> = new Set([
  'slide',
  'fade',
  'coverflow',
  'cards',
]);

const ALLOWED_CALLOUT_VARIANTS: ReadonlySet<CalloutVariant> = new Set([
  'info',
  'tip',
  'warning',
  'important',
]);

const ALLOWED_CTA_VARIANTS: ReadonlySet<CtaButtonVariant> = new Set([
  'primary',
  'secondary',
  'outline',
]);

const ALLOWED_COVER_MODES: ReadonlySet<CoverMode> = new Set([
  'none',
  'image',
  'slider',
]);

const ALLOWED_YOUTUBE_HOSTS: ReadonlySet<string> = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'www.youtube-nocookie.com',
  'youtube-nocookie.com',
]);

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function isSafeUrl(url: string, allowMailtoTel = false): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  // Reject control characters or whitespace-obfuscated schemes
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 31 || code === 127) {
      return false;
    }
  }

  // Relative path starting with single '/'
  if (trimmed.startsWith('/')) {
    return !trimmed.startsWith('//');
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return true;
    }
    if (
      allowMailtoTel &&
      (parsed.protocol === 'mailto:' || parsed.protocol === 'tel:')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function isValidYoutubeUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return ALLOWED_YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function normalizeOptionalString(
  value: unknown,
  maxLen = 2048,
): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : undefined;
}

function validateSlides(rawSlides: unknown, contextLabel: string): PostSlide[] {
  if (!Array.isArray(rawSlides)) {
    throw new BadRequestException(`${contextLabel}: slides має бути масивом`);
  }
  if (rawSlides.length > MAX_SLIDES) {
    throw new BadRequestException(
      `${contextLabel}: максимальна кількість слайдів — ${MAX_SLIDES}`,
    );
  }

  return rawSlides.map((rawSlide, index) => {
    if (!isPlainObject(rawSlide) || typeof rawSlide.url !== 'string') {
      throw new BadRequestException(
        `${contextLabel}: слайд #${index + 1} повинен містити url`,
      );
    }
    const url = rawSlide.url.trim();
    if (!isSafeUrl(url, false)) {
      throw new BadRequestException(
        `${contextLabel}: небезпечний або невалідний URL у слайді #${index + 1}`,
      );
    }
    const alt = normalizeOptionalString(rawSlide.alt, 300);
    const caption = normalizeOptionalString(rawSlide.caption, 500);
    return {
      url,
      ...(alt ? { alt } : {}),
      ...(caption ? { caption } : {}),
    };
  });
}

function validateAnimationAttr(attrs: Record<string, unknown>): void {
  if (attrs.animation === undefined) return;
  if (
    typeof attrs.animation !== 'string' ||
    !ALLOWED_ANIMATIONS.has(attrs.animation as BlockAnimationPreset)
  ) {
    throw new BadRequestException('Невалідний пресет анімації блоку');
  }
}

function validateMarks(marks: unknown): TiptapMark[] | undefined {
  if (marks === undefined) return undefined;
  if (!Array.isArray(marks)) {
    throw new BadRequestException('Невалідний формат marks у контенті');
  }

  return marks.map((mark) => {
    if (!isPlainObject(mark) || typeof mark.type !== 'string') {
      throw new BadRequestException('Невалідний елемент mark у контенті');
    }
    if (!ALLOWED_MARK_TYPES.has(mark.type)) {
      throw new BadRequestException(
        `Непідтримуваний тип форматування: ${mark.type}`,
      );
    }

    if (mark.attrs !== undefined && !isPlainObject(mark.attrs)) {
      throw new BadRequestException('Атрибути mark мають бути об’єктом');
    }

    if (mark.type === 'link') {
      const href = mark.attrs?.href;
      if (typeof href !== 'string' || !isSafeUrl(href, true)) {
        throw new BadRequestException('Небезпечне або невалідне посилання');
      }
    }

    return {
      type: mark.type,
      ...(mark.attrs ? { attrs: mark.attrs } : {}),
    };
  });
}

function validateNodeAttributes(
  type: string,
  attrs: Record<string, unknown>,
): Record<string, unknown> {
  validateAnimationAttr(attrs);

  if (type === 'image') {
    const src = attrs.src;
    if (typeof src !== 'string' || !isSafeUrl(src, false)) {
      throw new BadRequestException('Невалідний URL зображення');
    }
  }

  if (type === 'youtube') {
    const src = attrs.src;
    if (typeof src !== 'string' || !isValidYoutubeUrl(src)) {
      throw new BadRequestException('Дозволені лише коректні URL YouTube');
    }
  }

  if (type === 'inlineSlider') {
    const slides = validateSlides(attrs.slides ?? [], 'inlineSlider');
    const effect = attrs.effect ?? 'slide';
    if (
      typeof effect !== 'string' ||
      !ALLOWED_SLIDER_EFFECTS.has(effect as SliderEffect)
    ) {
      throw new BadRequestException('Невалідний ефект слайдера');
    }
    const rawDelay = Number(attrs.autoplayDelayMs ?? 4000);
    const autoplayDelayMs = Number.isFinite(rawDelay)
      ? Math.min(15000, Math.max(1500, Math.round(rawDelay)))
      : 4000;

    return {
      ...attrs,
      slides,
      effect,
      autoplay: Boolean(attrs.autoplay),
      autoplayDelayMs,
    };
  }

  if (type === 'linkPreview') {
    const url = attrs.url;
    if (typeof url !== 'string' || !isSafeUrl(url, false)) {
      throw new BadRequestException('Невалідний URL у картці посилання');
    }
    if (attrs.image !== undefined && attrs.image !== '') {
      if (typeof attrs.image !== 'string' || !isSafeUrl(attrs.image, false)) {
        throw new BadRequestException('Невалідний URL прев’ю-зображення');
      }
    }
  }

  if (type === 'callout' && attrs.variant !== undefined) {
    if (
      typeof attrs.variant !== 'string' ||
      !ALLOWED_CALLOUT_VARIANTS.has(attrs.variant as CalloutVariant)
    ) {
      throw new BadRequestException('Невалідний тип інфо-блоку');
    }
  }

  if (type === 'ctaButton') {
    const href = attrs.href;
    if (typeof href !== 'string' || !isSafeUrl(href, true)) {
      throw new BadRequestException('Невалідний URL кнопки-посилання');
    }
    if (attrs.variant !== undefined) {
      if (
        typeof attrs.variant !== 'string' ||
        !ALLOWED_CTA_VARIANTS.has(attrs.variant as CtaButtonVariant)
      ) {
        throw new BadRequestException('Невалідний варіант кнопки');
      }
    }
  }

  if (type === 'documentCard') {
    const url = attrs.url;
    if (typeof url !== 'string' || !isSafeUrl(url, false)) {
      throw new BadRequestException('Невалідний URL документа');
    }
  }

  return attrs;
}

export function validateAndNormalizeTiptapDoc(input: unknown): TiptapDoc {
  if (!isPlainObject(input) || input.type !== 'doc') {
    throw new BadRequestException(
      'contentJson повинен бути валідним документом Tiptap (type: "doc")',
    );
  }

  let totalNodes = 0;

  const visit = (node: unknown, depth: number): TiptapNode => {
    if (depth > MAX_TREE_DEPTH) {
      throw new BadRequestException(
        `Перевищено максимальну глибину вкладеності контенту (${MAX_TREE_DEPTH})`,
      );
    }

    totalNodes += 1;
    if (totalNodes > MAX_TOTAL_NODES) {
      throw new BadRequestException(
        `Перевищено максимальну кількість блоків у документі (${MAX_TOTAL_NODES})`,
      );
    }

    if (!isPlainObject(node) || typeof node.type !== 'string') {
      throw new BadRequestException('Невалідний вузол у contentJson');
    }

    if (!ALLOWED_NODE_TYPES.has(node.type)) {
      throw new BadRequestException(`Непідтримуваний тип блоку: ${node.type}`);
    }

    if (node.attrs !== undefined && !isPlainObject(node.attrs)) {
      throw new BadRequestException('Атрибути вузла мають бути об’єктом');
    }

    const attrs = node.attrs
      ? validateNodeAttributes(node.type, node.attrs)
      : undefined;

    const marks = validateMarks(node.marks);

    let content: TiptapNode[] | undefined;
    if (node.content !== undefined) {
      if (!Array.isArray(node.content)) {
        throw new BadRequestException(
          'Властивість content вузла має бути масивом',
        );
      }
      content = node.content.map((child) => visit(child, depth + 1));
    }

    const text = typeof node.text === 'string' ? node.text : undefined;

    return {
      type: node.type,
      ...(attrs ? { attrs } : {}),
      ...(marks ? { marks } : {}),
      ...(content ? { content } : {}),
      ...(text !== undefined ? { text } : {}),
    };
  };

  const normalized = visit(input, 0);
  return {
    type: 'doc',
    content: normalized.content ?? [],
  };
}

export function validateAndNormalizeCoverConfig(
  input: unknown,
): PostCoverConfig | null {
  if (input === null || input === undefined) {
    return null;
  }

  if (!isPlainObject(input)) {
    throw new BadRequestException('coverConfig має бути об’єктом');
  }

  const rawMode = input.mode;
  if (
    typeof rawMode !== 'string' ||
    !ALLOWED_COVER_MODES.has(rawMode as CoverMode)
  ) {
    throw new BadRequestException(
      'coverConfig.mode повинен бути одним із: none, image, slider',
    );
  }
  const mode = rawMode as CoverMode;

  const imageUrl = normalizeOptionalString(input.imageUrl, 2048);
  if (imageUrl && !isSafeUrl(imageUrl, false)) {
    throw new BadRequestException('Невалідний URL зображення обкладинки');
  }
  if (mode === 'image' && !imageUrl) {
    throw new BadRequestException(
      'Для режиму обкладинки "image" необхідно вказати imageUrl',
    );
  }

  const imageAlt = normalizeOptionalString(input.imageAlt, 300);

  let slides: PostSlide[] | undefined;
  if (input.slides !== undefined) {
    slides = validateSlides(input.slides, 'coverConfig');
  }
  if (mode === 'slider' && (!slides || slides.length === 0)) {
    throw new BadRequestException(
      'Для режиму обкладинки "slider" необхідно додати хоча б одне зображення',
    );
  }

  const rawEffect = input.effect ?? 'slide';
  if (
    typeof rawEffect !== 'string' ||
    !ALLOWED_SLIDER_EFFECTS.has(rawEffect as SliderEffect)
  ) {
    throw new BadRequestException('Невалідний ефект слайдера обкладинки');
  }

  const rawDelay = Number(input.autoplayDelayMs ?? 4500);
  const autoplayDelayMs = Number.isFinite(rawDelay)
    ? Math.min(15000, Math.max(1500, Math.round(rawDelay)))
    : 4500;

  return {
    mode,
    ...(imageUrl ? { imageUrl } : {}),
    ...(imageAlt ? { imageAlt } : {}),
    ...(slides ? { slides } : {}),
    effect: rawEffect as SliderEffect,
    autoplay: Boolean(input.autoplay),
    autoplayDelayMs,
    showInList: input.showInList !== false,
    showInPost: input.showInPost !== false,
  };
}

export function extractPlainTextFromTiptap(
  doc: TiptapDoc,
  maxLength = 300,
): string {
  const chunks: string[] = [];

  const collect = (node: TiptapNode): void => {
    if (typeof node.text === 'string' && node.text.trim()) {
      chunks.push(node.text.trim());
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        collect(child);
      }
    }
  };

  for (const node of doc.content ?? []) {
    collect(node);
  }

  const fullText = chunks.join(' ').replace(/\s+/g, ' ').trim();
  if (fullText.length <= maxLength) {
    return fullText;
  }

  return `${fullText.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function resolveCoverImageUrl(
  coverConfig: PostCoverConfig | null,
  explicitImageUrl?: string,
): string {
  if (coverConfig) {
    if (coverConfig.mode === 'none') {
      return '';
    }
    if (coverConfig.mode === 'image') {
      return coverConfig.imageUrl ?? '';
    }
    if (coverConfig.mode === 'slider') {
      return coverConfig.slides?.[0]?.url ?? '';
    }
  }

  const normalizedExplicit = explicitImageUrl?.trim() ?? '';
  if (!normalizedExplicit) return '';
  if (!isSafeUrl(normalizedExplicit, false)) {
    throw new BadRequestException('Невалідний URL зображення');
  }
  return normalizedExplicit;
}
