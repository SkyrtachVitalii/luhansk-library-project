import {
  DEFAULT_SCROLL_EXTRA_OFFSET,
  FALLBACK_MOBILE_HEADER_HEIGHT,
  getHeaderHeight,
  getScrollOffset,
  getSiteHeaderElement,
  resolveScrollBehavior,
  resolveTargetElement,
  scrollToElement,
  scrollToHash,
  scrollToTop,
} from './scroll';

const mockElementRect = (
  element: HTMLElement,
  rect: Partial<DOMRect>,
) => {
  jest.spyOn(element, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: rect.top ?? 0,
    top: rect.top ?? 0,
    left: rect.left ?? 0,
    right: rect.right ?? 0,
    bottom: rect.bottom ?? 0,
    width: rect.width ?? 0,
    height: rect.height ?? 0,
    toJSON: () => ({}),
  } as DOMRect);
};

describe('scroll utilities', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    document.documentElement.style.cssText = '';
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      writable: true,
      value: 0,
    });
    Object.defineProperty(window, 'innerWidth', {
      configurable: true,
      writable: true,
      value: 1280,
    });
    window.scrollTo = jest.fn();
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('getSiteHeaderElement & getHeaderHeight', () => {
    it('selects only [data-site-header="true"] and ignores post <header> elements', () => {
      const postHeader = document.createElement('header');
      postHeader.textContent = 'Post Header';
      mockElementRect(postHeader, { height: 60 });

      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 168 });

      document.body.appendChild(postHeader);
      document.body.appendChild(siteHeader);

      expect(getSiteHeaderElement()).toBe(siteHeader);
      expect(getHeaderHeight()).toBe(168);
    });

    it('tracks dynamic desktop header height changes (e.g. wrapped nav or scaled font)', () => {
      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      document.body.appendChild(siteHeader);

      mockElementRect(siteHeader, { height: 167.4 });
      expect(getHeaderHeight()).toBe(168);

      mockElementRect(siteHeader, { height: 212.2 });
      expect(getHeaderHeight()).toBe(213);
    });

    it('returns mobile header height (82px) on mobile viewport', () => {
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 375,
      });

      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 82 });
      document.body.appendChild(siteHeader);

      expect(getHeaderHeight()).toBe(82);
    });

    it('returns 0 when site header is static or hidden', () => {
      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      mockElementRect(siteHeader, { height: 180 });
      document.body.appendChild(siteHeader);

      siteHeader.style.position = 'static';
      expect(getHeaderHeight()).toBe(0);

      siteHeader.style.position = 'sticky';
      siteHeader.style.display = 'none';
      expect(getHeaderHeight()).toBe(0);
    });

    it('falls back to --header-height CSS variable and mobile 82px when rect height is 0', () => {
      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 0 });
      document.body.appendChild(siteHeader);

      document.documentElement.style.setProperty('--header-height', '194px');
      expect(getHeaderHeight()).toBe(194);

      document.documentElement.style.removeProperty('--header-height');
      Object.defineProperty(window, 'innerWidth', {
        configurable: true,
        writable: true,
        value: 375,
      });
      expect(getHeaderHeight()).toBe(FALLBACK_MOBILE_HEADER_HEIGHT);
    });

    it('computes getScrollOffset with default and custom extraOffset', () => {
      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 150 });
      document.body.appendChild(siteHeader);

      expect(getScrollOffset()).toBe(150 + DEFAULT_SCROLL_EXTRA_OFFSET);
      expect(getScrollOffset(10)).toBe(160);
    });
  });

  describe('resolveScrollBehavior', () => {
    it('downgrades smooth to instant when prefers-reduced-motion: reduce matches', () => {
      window.matchMedia = jest.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }));

      expect(resolveScrollBehavior('smooth')).toBe('instant');
      expect(resolveScrollBehavior('auto')).toBe('auto');
    });
  });

  describe('resolveTargetElement & scrollToElement', () => {
    it('scrolls to element subtracting header height and extra offset', () => {
      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 200 });
      document.body.appendChild(siteHeader);

      const target = document.createElement('section');
      target.id = 'posts-list-top';
      mockElementRect(target, { top: 650 });
      document.body.appendChild(target);

      Object.defineProperty(window, 'scrollY', {
        configurable: true,
        writable: true,
        value: 500,
      });

      // elementTop = 650 + 500 = 1150; targetY = 1150 - 200 - 20 = 930
      const result = scrollToElement('#posts-list-top');
      expect(result).toBe(true);
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 930,
        left: 0,
        behavior: 'smooth',
      });
    });

    it('clamps negative targetY to 0', () => {
      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 208 });
      document.body.appendChild(siteHeader);

      const target = document.createElement('div');
      target.id = 'posts-list-top';
      mockElementRect(target, { top: 100 });
      document.body.appendChild(target);

      const result = scrollToElement(target);
      expect(result).toBe(true);
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 0,
        left: 0,
        behavior: 'smooth',
      });
    });

    it('returns false when target does not exist', () => {
      expect(resolveTargetElement('#missing-element')).toBeNull();
      expect(scrollToElement('#missing-element')).toBe(false);
      expect(window.scrollTo).not.toHaveBeenCalled();
    });
  });

  describe('scrollToTop & scrollToHash', () => {
    it('scrolls to top (y=0) or delegates to target', () => {
      scrollToTop({ behavior: 'instant' });
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 0,
        left: 0,
        behavior: 'instant',
      });

      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 100 });
      document.body.appendChild(siteHeader);

      const section = document.createElement('div');
      section.id = 'top-section';
      mockElementRect(section, { top: 400 });
      document.body.appendChild(section);

      scrollToTop({ target: '#top-section', behavior: 'smooth', extraOffset: 20 });
      expect(window.scrollTo).toHaveBeenLastCalledWith({
        top: 280,
        left: 0,
        behavior: 'smooth',
      });
    });

    it('decodes Cyrillic hashes and ignores #login / #logout', () => {
      const siteHeader = document.createElement('header');
      siteHeader.setAttribute('data-site-header', 'true');
      siteHeader.style.position = 'sticky';
      mockElementRect(siteHeader, { height: 120 });
      document.body.appendChild(siteHeader);

      const section = document.createElement('div');
      section.id = 'статистика';
      mockElementRect(section, { top: 500 });
      document.body.appendChild(section);

      const loginEl = document.createElement('div');
      loginEl.id = 'login';
      document.body.appendChild(loginEl);

      expect(scrollToHash('#login')).toBe(false);
      expect(scrollToHash('#logout')).toBe(false);
      expect(window.scrollTo).not.toHaveBeenCalled();

      const encodedHash = `#${encodeURIComponent('статистика')}`;
      expect(scrollToHash(encodedHash)).toBe(true);
      expect(window.scrollTo).toHaveBeenCalledWith({
        top: 360,
        left: 0,
        behavior: 'smooth',
      });
    });
  });
});
