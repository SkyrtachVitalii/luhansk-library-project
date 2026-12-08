/**
 * Адреса бекенду для запитів, які йдуть з Node (SSR, Route Handlers).
 *
 * BACKEND_API_URL — серверна змінна, вона не потрапляє у клієнтський бандл
 * і дозволяє мати різні внутрішню та зовнішню адреси. NEXT_PUBLIC_API_URL
 * лишається запасним варіантом для сумісності з поточним оточенням.
 *
 * Node 18+ резолвить `localhost` у ::1 раніше за 127.0.0.1, тож якщо бекенд
 * слухає лише IPv4, SSR-запити падають з ECONNREFUSED. Нормалізуємо тут один
 * раз, замість того щоб дублювати цей обхід у кожному місці виклику.
 */
export const BACKEND_URL = (
  process.env.BACKEND_API_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:5000'
)
  .replace('localhost', '127.0.0.1')
  .replace(/\/$/, '');

/**
 * Адреса, видима браузеру. Потрібна лише там, де з'єднання йде напряму
 * з клієнта повз Next.js — зараз це тільки socket.io.
 */
export const PUBLIC_BACKEND_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000'
).replace(/\/$/, '');

// У браузері ходимо відносним шляхом, щоб запит пройшов через rewrites або
// Route Handlers Next.js і куки лишились first-party.
export const API_URL = typeof window === 'undefined' ? BACKEND_URL : '';

/** Холодний старт Neon plus запуск функції бекенду — але не нескінченно. */
export const FETCH_TIMEOUT_MS = 15_000;

/**
 * Обгортка навколо нативного fetch API, яка автоматично підставляє API_URL,
 * за замовчуванням обробляє JSON content-type та стандартизує викидання помилок.
 */
export async function fetchApi<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const url = API_URL ? `${API_URL}${cleanEndpoint}` : cleanEndpoint;

  const headers = new Headers(options.headers || {});
  
  // За замовчуванням встановлюємо application/json, якщо є тіло запиту і не вказано content-type
  if (options.body && typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  // Тут можна налаштувати обробку помилок залежно від того, як бекенд їх повертає
  if (!res.ok) {
    let errorMessage = `API Error: ${res.status} ${res.statusText}`;
    try {
      const errorData = await res.json();
      if (errorData && errorData.message) {
        errorMessage = errorData.message;
      }
    } catch (e) {
      // Ігноруємо, якщо відповідь не є JSON
    }
    throw new Error(errorMessage);
  }

  // Обробка порожніх відповідей (наприклад, 204 No Content)
  if (res.status === 204) {
    return {} as T;
  }

  return res.json();
}
