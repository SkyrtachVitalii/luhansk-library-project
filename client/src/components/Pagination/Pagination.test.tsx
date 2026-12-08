import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Pagination from './Pagination';
import {
  DEFAULT_SCROLL_EXTRA_OFFSET,
  scrollToElement,
  scrollToTop,
} from '@/utils/scroll';

interface MockLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  scroll?: boolean;
  children: React.ReactNode;
}

const linkScrollProps: Array<{ href: string; scroll: boolean | undefined }> = [];

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, scroll, children, onClick, ...rest }: MockLinkProps) => {
    linkScrollProps.push({ href, scroll });
    return (
      <a
        href={href}
        data-scroll={String(scroll)}
        onClick={(e) => {
          e.preventDefault();
          onClick?.(e);
        }}
        {...rest}
      >
        {children}
      </a>
    );
  },
}));

jest.mock('@/utils/scroll', () => {
  const actual = jest.requireActual<typeof import('@/utils/scroll')>(
    '@/utils/scroll',
  );
  return {
    ...actual,
    scrollToElement: jest.fn(() => true),
    scrollToTop: jest.fn(),
  };
});

const mockedScrollToElement = jest.mocked(scrollToElement);
const mockedScrollToTop = jest.mocked(scrollToTop);

describe('Pagination', () => {
  beforeEach(() => {
    linkScrollProps.length = 0;
    mockedScrollToElement.mockClear();
    mockedScrollToElement.mockReturnValue(true);
    mockedScrollToTop.mockClear();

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

  it('renders Next Links with scroll={false} and scrolls to scrollTarget after user click + page commit', () => {
    const { rerender } = render(
      <Pagination
        currentPage={1}
        totalPages={5}
        baseUrl="/news"
        scrollTarget="#posts-list-top"
      />,
    );

    expect(linkScrollProps.length).toBeGreaterThan(0);
    expect(linkScrollProps.every((item) => item.scroll === false)).toBe(true);
    expect(mockedScrollToElement).not.toHaveBeenCalled();
    expect(mockedScrollToTop).not.toHaveBeenCalled();

    const page2Link = screen.getByRole('link', { name: '2' });
    fireEvent.click(page2Link, { button: 0 });

    expect(mockedScrollToElement).not.toHaveBeenCalled();

    rerender(
      <Pagination
        currentPage={2}
        totalPages={5}
        baseUrl="/news"
        scrollTarget="#posts-list-top"
      />,
    );

    expect(mockedScrollToElement).toHaveBeenCalledTimes(1);
    expect(mockedScrollToElement).toHaveBeenCalledWith('#posts-list-top', {
      behavior: 'smooth',
      extraOffset: DEFAULT_SCROLL_EXTRA_OFFSET,
    });
  });

  it('does not auto-scroll when currentPage changes without user click (Back/Forward popstate)', () => {
    const { rerender } = render(
      <Pagination
        currentPage={2}
        totalPages={5}
        baseUrl="/news"
        scrollTarget="#posts-list-top"
      />,
    );

    rerender(
      <Pagination
        currentPage={1}
        totalPages={5}
        baseUrl="/news"
        scrollTarget="#posts-list-top"
      />,
    );

    expect(mockedScrollToElement).not.toHaveBeenCalled();
    expect(mockedScrollToTop).not.toHaveBeenCalled();
  });

  it('does not auto-scroll on modifier clicks (Ctrl+Click / Meta+Click)', () => {
    const { rerender } = render(
      <Pagination
        currentPage={1}
        totalPages={5}
        baseUrl="/news"
        scrollTarget="#posts-list-top"
      />,
    );

    fireEvent.click(screen.getByRole('link', { name: '2' }), {
      button: 0,
      ctrlKey: true,
    });

    rerender(
      <Pagination
        currentPage={2}
        totalPages={5}
        baseUrl="/news"
        scrollTarget="#posts-list-top"
      />,
    );

    expect(mockedScrollToElement).not.toHaveBeenCalled();
    expect(mockedScrollToTop).not.toHaveBeenCalled();
  });

  it('supports onPageChange mode, custom scrollOffset, and disableAutoScroll', () => {
    const handlePageChange = jest.fn();
    const { rerender } = render(
      <Pagination
        currentPage={1}
        totalPages={4}
        onPageChange={handlePageChange}
        scrollOffset={32}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(handlePageChange).toHaveBeenCalledWith(2);

    rerender(
      <Pagination
        currentPage={2}
        totalPages={4}
        onPageChange={handlePageChange}
        scrollOffset={32}
      />,
    );

    expect(mockedScrollToTop).toHaveBeenCalledWith({ behavior: 'smooth' });

    mockedScrollToTop.mockClear();
    rerender(
      <Pagination
        currentPage={2}
        totalPages={4}
        onPageChange={handlePageChange}
        disableAutoScroll={true}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    rerender(
      <Pagination
        currentPage={3}
        totalPages={4}
        onPageChange={handlePageChange}
        disableAutoScroll={true}
      />,
    );

    expect(mockedScrollToTop).not.toHaveBeenCalled();
  });
});
