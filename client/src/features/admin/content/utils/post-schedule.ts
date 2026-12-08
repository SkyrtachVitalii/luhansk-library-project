import type { IPost } from '@/types';

const pad2 = (value: number): string => String(value).padStart(2, '0');

/**
 * Перевіряє, чи переданий ISO-рядок позначає момент часу в майбутньому.
 */
export function isIsoInFuture(
  iso: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!iso) return false;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() > now.getTime();
}

/**
 * Чи є пост запланованим на майбутню публікацію (`status === 'published'` і `publishedAt > now`).
 */
export function isPostScheduled(
  post: Pick<IPost, 'status' | 'publishedAt'>,
  now: Date = new Date(),
): boolean {
  return (
    (post.status ?? 'published') === 'published' &&
    isIsoInFuture(post.publishedAt, now)
  );
}

/**
 * Конвертує ISO-8601 рядок у формат `YYYY-MM-DDTHH:mm` у локальній таймзоні браузера для `<input type="datetime-local">`.
 */
export function toDateTimeLocalInputValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Парсить локальне значення `YYYY-MM-DDTHH:mm` (з `<input type="datetime-local">`) в ISO-8601 UTC рядок.
 */
export function fromDateTimeLocalInputValue(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(
    trimmed,
  );
  if (!match) {
    const fallback = new Date(trimmed);
    return Number.isNaN(fallback.getTime()) ? null : fallback.toISOString();
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);
  const seconds = match[6] ? Number(match[6]) : 0;

  const localDate = new Date(year, month - 1, day, hours, minutes, seconds, 0);
  if (
    Number.isNaN(localDate.getTime()) ||
    localDate.getFullYear() !== year ||
    localDate.getMonth() !== month - 1 ||
    localDate.getDate() !== day ||
    localDate.getHours() !== hours ||
    localDate.getMinutes() !== minutes
  ) {
    return null;
  }

  return localDate.toISOString();
}

/**
 * Пропонує найближчу наступну повну годину (`now + 1h`, `:00`) у форматі `YYYY-MM-DDTHH:mm`.
 */
export function getDefaultScheduledLocalValue(now: Date = new Date()): string {
  const next = new Date(now.getTime());
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return toDateTimeLocalInputValue(next.toISOString());
}

/**
 * Форматує дату й час публікації для таблиці та банерів адмінки (`dd.mm.yyyy, HH:mm`).
 */
export function formatAdminDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';

  return parsed.toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Повертає підпис локального часового поясу браузера, напр. `Europe/Kyiv (UTC+2)`.
 */
export function getLocalTimeZoneLabel(now: Date = new Date()): string {
  const offsetMinutes = -now.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const absMinutes = Math.abs(offsetMinutes);
  const offsetHours = Math.floor(absMinutes / 60);
  const remMinutes = absMinutes % 60;
  const utcLabel =
    remMinutes === 0
      ? `UTC${sign}${offsetHours}`
      : `UTC${sign}${offsetHours}:${pad2(remMinutes)}`;

  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return timeZone ? `${timeZone} (${utcLabel})` : utcLabel;
  } catch {
    return utcLabel;
  }
}
