'use client';

import { useEffect } from 'react';

/**
 * Межа помилок для всіх сторінок сайту. Серверні фетчери кидають виняток, коли
 * бекенд віддав не 2xx — раніше кожна сторінка ловила це сама і малювала
 * власний червоний рядок.
 *
 * Сторінки зі статичним вмістом (`ContentPage`) сюди не потрапляють: там
 * недоступний бекенд свідомо дає заглушку, а не помилку.
 */
export default function WebsiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container py-10 text-center">
      <h2 className="text-red-500">Не вдалося завантажити дані</h2>
      <p className="py-4 text-gray-500">
        Сервіс тимчасово недоступний. Спробуйте оновити сторінку за кілька
        хвилин.
      </p>
      <button
        type="button"
        onClick={reset}
        className="underline"
      >
        Спробувати ще раз
      </button>
    </div>
  );
}
