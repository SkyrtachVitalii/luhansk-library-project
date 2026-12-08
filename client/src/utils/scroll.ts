import type {
  ScrollTarget,
  ScrollToElementOptions,
  ScrollToTopOptions,
} from '@/types';

export const SITE_HEADER_SELECTOR = '[data-site-header="true"]';
export const DEFAULT_SCROLL_EXTRA_OFFSET = 20;
export const MOBILE_BREAKPOINT_PX = 768;
export const FALLBACK_MOBILE_HEADER_HEIGHT = 82;
export const NON_SCROLL_HASHES: ReadonlySet<string> = new Set(['login', 'logout']);

const isBrowser = (): boolean =>
  typeof window !== 'undefined' && typeof document !== 'undefined';

/**
 * Повертає підсумкову поведінку скролу з урахуванням `prefers-reduced-motion`.
 */
export const resolveScrollBehavior = (
  behavior: ScrollBehavior = 'smooth',
): ScrollBehavior => {
  if (behavior !== 'smooth') {
    return behavior;
  }

  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'instant';
  }

  return 'smooth';
};

/**
 * Знаходить головний хедер сайту за явним маркером `[data-site-header="true"]`,
 * ігноруючи інші семантичні `<header>` всередині постів чи карток.
 */
export const getSiteHeaderElement = (): HTMLElement | null => {
  if (!isBrowser()) {
    return null;
  }

  return document.querySelector<HTMLElement>(SITE_HEADER_SELECTOR);
};

/**
 * Визначає фактичну висоту головного sticky/fixed-хедера на будь-якому пристрої.
 */
export const getHeaderHeight = (): number => {
  if (!isBrowser()) {
    return 0;
  }

  const header = getSiteHeaderElement();
  if (header) {
    const style = window.getComputedStyle(header);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return 0;
    }

    if (style.position === 'static' || style.position === 'relative') {
      return 0;
    }

    const rectHeight = header.getBoundingClientRect().height;
    const measured = rectHeight > 0 ? rectHeight : header.offsetHeight;
    if (measured > 0) {
      return Math.ceil(measured);
    }
  }

  const cssVar = window
    .getComputedStyle(document.documentElement)
    .getPropertyValue('--header-height')
    .trim();
  const parsed = Number.parseFloat(cssVar);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.ceil(parsed);
  }

  if (header) {
    return window.innerWidth <= MOBILE_BREAKPOINT_PX
      ? FALLBACK_MOBILE_HEADER_HEIGHT
      : 0;
  }

  return 0;
};

/**
 * Повертає сумарний відступ (висота хедера + додатковий візуальний запас).
 */
export const getScrollOffset = (
  extraOffset: number = DEFAULT_SCROLL_EXTRA_OFFSET,
): number => {
  return Math.max(0, getHeaderHeight() + extraOffset);
};

/**
 * Знаходить цільовий DOM-елемент за посиланням, `#id` або CSS-селектором.
 */
export const resolveTargetElement = (target: ScrollTarget): HTMLElement | null => {
  if (!isBrowser() || !target) {
    return null;
  }

  if (typeof HTMLElement !== 'undefined' && target instanceof HTMLElement) {
    return target;
  }

  if (typeof target === 'string') {
    const trimmed = target.trim();
    if (!trimmed) {
      return null;
    }

    if (trimmed.startsWith('#')) {
      const byId = document.getElementById(trimmed.slice(1));
      if (byId) {
        return byId;
      }
    }

    try {
      const selected = document.querySelector<HTMLElement>(trimmed);
      if (selected) {
        return selected;
      }
    } catch {
      // Невалідний CSS-селектор (наприклад, кириличний або числовий ID) не має падати
    }

    return document.getElementById(trimmed);
  }

  return null;
};

/**
 * Плавно або миттєво скролить до цільового елемента з урахуванням висоти хедера.
 */
export const scrollToElement = (
  target: ScrollTarget,
  options: ScrollToElementOptions = {},
): boolean => {
  if (!isBrowser()) {
    return false;
  }

  const element = resolveTargetElement(target);
  if (!element) {
    return false;
  }

  const headerOffset = options.respectHeader === false ? 0 : getHeaderHeight();
  const extraOffset = options.extraOffset ?? DEFAULT_SCROLL_EXTRA_OFFSET;
  const elementTop = element.getBoundingClientRect().top + window.scrollY;
  const targetY = Math.max(0, Math.round(elementTop - headerOffset - extraOffset));

  window.scrollTo({
    top: targetY,
    left: 0,
    behavior: resolveScrollBehavior(options.behavior ?? 'smooth'),
  });

  return true;
};

/**
 * Скролить до верху сторінки або до вказаного цільового елемента під хедером.
 */
export const scrollToTop = (options: ScrollToTopOptions = {}): void => {
  if (!isBrowser()) {
    return;
  }

  if (options.target) {
    const scrolled = scrollToElement(options.target, {
      behavior: options.behavior ?? 'smooth',
      extraOffset: options.extraOffset ?? DEFAULT_SCROLL_EXTRA_OFFSET,
    });
    if (scrolled) {
      return;
    }
  }

  window.scrollTo({
    top: 0,
    left: 0,
    behavior: resolveScrollBehavior(options.behavior ?? 'smooth'),
  });
};

/**
 * Безпечно скролить до елемента за `#hash` з урахуванням висоти хедера,
 * ігноруючи службові модальні хеші (`#login`, `#logout`).
 */
export const scrollToHash = (
  hash: string,
  options: ScrollToElementOptions = {},
): boolean => {
  if (!isBrowser()) {
    return false;
  }

  const rawId = hash.replace(/^#/, '').trim();
  if (!rawId) {
    return false;
  }

  let decodedId = rawId;
  try {
    decodedId = decodeURIComponent(rawId);
  } catch {
    decodedId = rawId;
  }

  if (NON_SCROLL_HASHES.has(decodedId)) {
    return false;
  }

  const element = document.getElementById(decodedId);
  if (!element) {
    return false;
  }

  return scrollToElement(element, options);
};
