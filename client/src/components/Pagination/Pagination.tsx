// client/src/components/Pagination/Pagination.tsx
"use client";

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import styles from './Pagination.module.scss';
import { PaginationProps } from '@/types';
import {
  DEFAULT_SCROLL_EXTRA_OFFSET,
  scrollToElement,
  scrollToTop,
} from '@/utils/scroll';

const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  baseUrl,
  scrollTarget,
  scrollOffset = DEFAULT_SCROLL_EXTRA_OFFSET,
  scrollBehavior = 'smooth',
  disableAutoScroll = false,
}) => {
  const pendingScrollRef = useRef(false);

  useEffect(() => {
    if (!pendingScrollRef.current || disableAutoScroll) {
      pendingScrollRef.current = false;
      return;
    }

    pendingScrollRef.current = false;

    let raf1: number | null = null;
    let raf2: number | null = null;

    raf1 = requestAnimationFrame(() => {
      raf1 = null;
      raf2 = requestAnimationFrame(() => {
        raf2 = null;
        if (scrollTarget) {
          const scrolled = scrollToElement(scrollTarget, {
            behavior: scrollBehavior,
            extraOffset: scrollOffset,
          });
          if (!scrolled) {
            scrollToTop({ behavior: scrollBehavior });
          }
        } else {
          scrollToTop({ behavior: scrollBehavior });
        }
      });
    });

    return () => {
      if (raf1 !== null) {
        cancelAnimationFrame(raf1);
      }
      if (raf2 !== null) {
        cancelAnimationFrame(raf2);
      }
    };
  }, [currentPage, disableAutoScroll, scrollTarget, scrollOffset, scrollBehavior]);

  if (totalPages <= 1) return null;

  const handlePageChange = (page: number) => {
    if (onPageChange && page >= 1 && page <= totalPages && page !== currentPage) {
      if (!disableAutoScroll) {
        pendingScrollRef.current = true;
      }
      onPageChange(page);
    }
  };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
      return pages;
    }

    pages.push(1);
    if (currentPage > 4) pages.push('...');

    const startPage = Math.max(2, currentPage - 1);
    const endPage = Math.min(totalPages - 1, currentPage + 1);

    for (let i = startPage; i <= endPage; i++) {
      if (i > 1 && i < totalPages) pages.push(i);
    }

    if (currentPage < totalPages - 3) pages.push('...');
    pages.push(totalPages);

    return pages;
  };

  const pageNumbers = getPageNumbers();

  const renderButton = (
    content: React.ReactNode,
    page: number,
    disabled: boolean = false,
    active: boolean = false,
  ) => {
    const className = `${styles.pageBtn} ${active ? styles.active : ''}`.trim();

    if (disabled) {
      return (
        <button type="button" className={className} disabled>
          {content}
        </button>
      );
    }

    if (baseUrl) {
      return (
        <Link
          href={`${baseUrl}?page=${page}`}
          scroll={false}
          className={className}
          aria-current={active ? 'page' : undefined}
          onClick={(e) => {
            if (
              !disableAutoScroll &&
              !active &&
              page !== currentPage &&
              !e.metaKey &&
              !e.ctrlKey &&
              !e.shiftKey &&
              !e.altKey &&
              e.button === 0
            ) {
              pendingScrollRef.current = true;
            }
          }}
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        type="button"
        className={className}
        aria-current={active ? 'page' : undefined}
        onClick={() => handlePageChange(page)}
      >
        {content}
      </button>
    );
  };

  return (
    <div className={styles.paginationContainer}>
      {/* Кнопка "Перша" */}
      {renderButton('Перша', 1, currentPage === 1)}

      {/* Кнопка "Попередня" */}
      {renderButton('Попередня', currentPage - 1, currentPage === 1)}

      {/* Цифри */}
      {pageNumbers.map((number, index) => {
        if (number === '...') {
          return (
            <span key={`dots-${index}`} className={styles.dots}>
              ...
            </span>
          );
        }

        return (
          <React.Fragment key={index}>
            {renderButton(number, number as number, false, currentPage === number)}
          </React.Fragment>
        );
      })}

      {/* Кнопка "Наступна" */}
      {renderButton('Наступна', currentPage + 1, currentPage === totalPages)}

      {/* Кнопка "Остання" */}
      {renderButton('Остання', totalPages, currentPage === totalPages)}
    </div>
  );
};

export default Pagination;
