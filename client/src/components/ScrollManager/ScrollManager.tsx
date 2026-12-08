"use client";

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { scrollToHash, scrollToTop } from '@/utils/scroll';

/**
 * Глобальний менеджер скролу для всіх маршрутів (публічних і адмінських):
 * - при переході на інший маршрут миттєво скролить угору або до #hash з урахуванням хедера;
 * - не заважає браузеру відновлювати позицію скролу при Назад/Вперед (popstate);
 * - при зміні #hash усередині сторінки плавно скролить до якоря під хедером.
 */
export default function ScrollManager() {
  const pathname = usePathname();
  const isFirstRenderRef = useRef(true);
  const isPopStateRef = useRef(false);

  useEffect(() => {
    let hashRafId: number | null = null;

    const handlePopState = () => {
      isPopStateRef.current = true;
    };

    const handleHashChange = () => {
      if (hashRafId !== null) {
        cancelAnimationFrame(hashRafId);
      }

      hashRafId = requestAnimationFrame(() => {
        hashRafId = null;
        if (window.location.hash) {
          scrollToHash(window.location.hash, { behavior: 'smooth' });
        }
      });
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);

    return () => {
      if (hashRafId !== null) {
        cancelAnimationFrame(hashRafId);
      }
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => {
    let raf1: number | null = null;
    let raf2: number | null = null;

    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;

      if (window.location.hash) {
        raf1 = requestAnimationFrame(() => {
          raf1 = null;
          scrollToHash(window.location.hash, { behavior: 'smooth' });
        });
      }

      return () => {
        if (raf1 !== null) {
          cancelAnimationFrame(raf1);
        }
      };
    }

    if (isPopStateRef.current) {
      isPopStateRef.current = false;
      return;
    }

    raf1 = requestAnimationFrame(() => {
      raf1 = null;
      raf2 = requestAnimationFrame(() => {
        raf2 = null;
        if (
          window.location.hash &&
          scrollToHash(window.location.hash, { behavior: 'smooth' })
        ) {
          return;
        }
        scrollToTop({ behavior: 'instant' });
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
  }, [pathname]);

  return null;
}
