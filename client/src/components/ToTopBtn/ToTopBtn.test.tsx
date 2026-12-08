import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ToTopBtn from './ToTopBtn';
import { scrollToTop } from '@/utils/scroll';

jest.mock('@/utils/scroll', () => {
  const actual = jest.requireActual<typeof import('@/utils/scroll')>(
    '@/utils/scroll',
  );
  return {
    ...actual,
    scrollToTop: jest.fn(),
  };
});

const mockedScrollToTop = jest.mocked(scrollToTop);

const setScrollY = (value: number) => {
  Object.defineProperty(window, 'scrollY', {
    configurable: true,
    writable: true,
    value,
  });
};

describe('ToTopBtn', () => {
  beforeEach(() => {
    mockedScrollToTop.mockClear();
    setScrollY(0);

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

  it('does not render when window.scrollY is <= 50', () => {
    setScrollY(50);
    render(<ToTopBtn />);

    expect(
      screen.queryByRole('button', { name: 'Прокрутити вгору' }),
    ).not.toBeInTheDocument();
  });

  it('shows when scrolling past 50px and hides when scrolling back to top', () => {
    render(<ToTopBtn />);

    expect(
      screen.queryByRole('button', { name: 'Прокрутити вгору' }),
    ).not.toBeInTheDocument();

    act(() => {
      setScrollY(120);
      fireEvent.scroll(window);
    });

    expect(
      screen.getByRole('button', { name: 'Прокрутити вгору' }),
    ).toBeInTheDocument();

    act(() => {
      setScrollY(0);
      fireEvent.scroll(window);
    });

    expect(
      screen.queryByRole('button', { name: 'Прокрутити вгору' }),
    ).not.toBeInTheDocument();
  });

  it('renders immediately on mount when page is already scrolled past 50px', () => {
    setScrollY(200);
    render(<ToTopBtn />);

    expect(
      screen.getByRole('button', { name: 'Прокрутити вгору' }),
    ).toBeInTheDocument();
  });

  it('calls scrollToTop({ behavior: "smooth" }) on click', () => {
    setScrollY(180);
    render(<ToTopBtn />);

    const button = screen.getByRole('button', { name: 'Прокрутити вгору' });
    fireEvent.click(button);

    expect(mockedScrollToTop).toHaveBeenCalledTimes(1);
    expect(mockedScrollToTop).toHaveBeenCalledWith({ behavior: 'smooth' });
  });

  it('removes scroll event listener on unmount', () => {
    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');
    const { unmount } = render(<ToTopBtn />);

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'scroll',
      expect.any(Function),
    );
  });
});
