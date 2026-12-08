"use client";

import { useEffect, useState } from 'react';
import {
  getHeaderHeight,
  getSiteHeaderElement,
  scrollToElement,
  scrollToHash,
  scrollToTop,
} from '@/utils/scroll';

/**
 * Клієнтський хук для реактивного відстеження висоти головного хедера
 * та виклику функцій скролу на публічних і адмінських сторінках.
 */
export function useHeaderScroll() {
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    const updateHeight = () => {
      setHeaderHeight(getHeaderHeight());
    };

    const frameId = requestAnimationFrame(updateHeight);
    window.addEventListener('resize', updateHeight);

    const header = getSiteHeaderElement();
    let observer: ResizeObserver | null = null;

    if (header && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateHeight);
      observer.observe(header);
    }

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', updateHeight);
      observer?.disconnect();
    };
  }, []);

  return {
    headerHeight,
    getHeaderHeight,
    scrollToElement,
    scrollToTop,
    scrollToHash,
  };
}
