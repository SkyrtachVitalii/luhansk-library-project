import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { useHeaderScroll } from './useHeaderScroll';

function TestHarness() {
  const { headerHeight, scrollToElement, scrollToTop } = useHeaderScroll();

  return (
    <div>
      <span data-testid="header-height">{headerHeight}</span>
      <button
        type="button"
        onClick={() => scrollToElement('#target-block', { extraOffset: 20 })}
      >
        Scroll Element
      </button>
      <button type="button" onClick={() => scrollToTop({ behavior: 'instant' })}>
        Scroll Top
      </button>
    </div>
  );
}

describe('useHeaderScroll', () => {
  let resizeCallback: ResizeObserverCallback | null = null;
  let currentHeaderHeight = 160;

  beforeEach(() => {
    document.body.innerHTML = '';
    currentHeaderHeight = 160;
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

    global.ResizeObserver = class ResizeObserver {
      constructor(cb: ResizeObserverCallback) {
        resizeCallback = cb;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    };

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
    resizeCallback = null;
  });

  it('tracks headerHeight reactively via ResizeObserver and exposes scroll helpers', () => {
    const header = document.createElement('header');
    header.setAttribute('data-site-header', 'true');
    header.style.position = 'sticky';
    jest.spyOn(header, 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          height: currentHeaderHeight,
          top: 0,
          left: 0,
          right: 0,
          bottom: currentHeaderHeight,
          width: 1200,
          x: 0,
          y: 0,
          toJSON: () => ({}),
        }) as DOMRect,
    );
    document.body.appendChild(header);

    const target = document.createElement('div');
    target.id = 'target-block';
    jest.spyOn(target, 'getBoundingClientRect').mockReturnValue({
      top: 500,
      left: 0,
      right: 0,
      bottom: 600,
      width: 800,
      height: 100,
      x: 0,
      y: 500,
      toJSON: () => ({}),
    } as DOMRect);
    document.body.appendChild(target);

    render(<TestHarness />);

    expect(screen.getByTestId('header-height')).toHaveTextContent('160');

    currentHeaderHeight = 208;
    act(() => {
      if (resizeCallback) {
        resizeCallback([], {} as ResizeObserver);
      }
    });

    expect(screen.getByTestId('header-height')).toHaveTextContent('208');

    screen.getByText('Scroll Element').click();
    expect(window.scrollTo).toHaveBeenCalledWith({
      top: 272,
      left: 0,
      behavior: 'smooth',
    });

    screen.getByText('Scroll Top').click();
    expect(window.scrollTo).toHaveBeenLastCalledWith({
      top: 0,
      left: 0,
      behavior: 'instant',
    });
  });
});
