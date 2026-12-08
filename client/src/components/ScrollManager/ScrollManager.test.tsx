import React from 'react';
import { act, render } from '@testing-library/react';
import ScrollManager from './ScrollManager';

let mockPathname = '/news';

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

const mockRect = (element: HTMLElement, rect: Partial<DOMRect>) => {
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

describe('ScrollManager', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    mockPathname = '/news';
    window.history.replaceState(null, '', '/news');
    Object.defineProperty(window, 'scrollY', {
      configurable: true,
      writable: true,
      value: 0,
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

    jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((cb: FrameRequestCallback) => {
        cb(0);
        return 1;
      });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('scrolls to top instantly on pathname change', () => {
    const { rerender } = render(<ScrollManager />);
    expect(window.scrollTo).not.toHaveBeenCalled();

    mockPathname = '/about';
    rerender(<ScrollManager />);

    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
  });

  it('preserves browser scroll position on popstate navigation', () => {
    const { rerender } = render(<ScrollManager />);

    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });

    mockPathname = '/admin/all-users';
    rerender(<ScrollManager />);

    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it('scrolls smoothly to hash with header offset on hashchange and ignores #login', () => {
    const header = document.createElement('header');
    header.setAttribute('data-site-header', 'true');
    header.style.position = 'sticky';
    mockRect(header, { height: 160 });
    document.body.appendChild(header);

    const statSection = document.createElement('section');
    statSection.id = 'stat';
    mockRect(statSection, { top: 600 });
    document.body.appendChild(statSection);

    const loginSection = document.createElement('div');
    loginSection.id = 'login';
    mockRect(loginSection, { top: 300 });
    document.body.appendChild(loginSection);

    render(<ScrollManager />);

    window.history.replaceState(null, '', '/reports#stat');
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    // 600 - 160 (header) - 20 (extraOffset) = 420
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 420,
      left: 0,
      behavior: 'smooth',
    });

    (window.scrollTo as jest.Mock).mockClear();

    window.history.replaceState(null, '', '/news#login');
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });

    expect(window.scrollTo).not.toHaveBeenCalled();
  });
});
