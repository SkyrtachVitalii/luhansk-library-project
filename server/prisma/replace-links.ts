const MARKER = '/upload/';

const percentEncode = (char: string): string =>
  `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`;

/**
 * Один і той самий файл у старому HTML зустрічається в різних написаннях:
 * сирим, після encodeURI, та з додатково закодованими дужками — 445 із 1862
 * шляхів архіву містять `(` і `)`, які encodeURI не чіпає.
 */
const encodingVariants = (key: string): string[] => {
  const encoded = encodeURI(key);
  const strict = encoded.replace(/[()'!*]/g, percentEncode);
  const perSegment = key.split('/').map(encodeURIComponent).join('/');

  const variants = [key, encoded, strict, perSegment];
  // У дикій природі трапляється і нижній регістр hex-послідовностей
  return [
    ...variants,
    ...variants.map((v) => v.replace(/%[0-9A-F]{2}/g, (m) => m.toLowerCase())),
  ];
};

/**
 * Будує функцію заміни старих шляхів `/upload/...` на Cloudinary URL.
 *
 * Регулярка тут не годиться: серед імен файлів є кирилиця, пробіли й дужки,
 * тож ані ASCII-клас символів, ані жадібне читання до роздільника не працюють.
 * Замість цього йдемо по тексту вручну і в кожній позиції `/upload/` шукаємо
 * найдовший відомий шлях. Курсор перестрибує підставлений URL, тому результат
 * заміни повторно не сканується — вкладені `/upload/` у самих Cloudinary URL
 * не спричиняють подвійної заміни.
 */
export const buildReplacer = (
  map: Record<string, string>,
): ((text: string) => string) => {
  const lookup = new Map<string, string>();
  for (const [key, url] of Object.entries(map)) {
    for (const variant of encodingVariants(key)) {
      // Перший запис виграє: точний шлях важливіший за похідні варіанти
      if (!lookup.has(variant)) lookup.set(variant, url);
    }
  }

  let maxLen = 0;
  let minLen = Number.MAX_SAFE_INTEGER;
  for (const key of lookup.keys()) {
    if (key.length > maxLen) maxLen = key.length;
    if (key.length < minLen) minLen = key.length;
  }

  return (text: string): string => {
    if (!text || lookup.size === 0) return text || '';

    let out = '';
    let cursor = 0;

    for (;;) {
      const idx = text.indexOf(MARKER, cursor);
      if (idx === -1) return out + text.slice(cursor);

      out += text.slice(cursor, idx);

      let hit: string | undefined;
      const limit = Math.min(maxLen, text.length - idx);
      for (let len = limit; len >= minLen; len--) {
        const candidate = text.slice(idx, idx + len);
        if (lookup.has(candidate)) {
          hit = candidate;
          break;
        }
      }

      if (hit) {
        out += lookup.get(hit);
        cursor = idx + hit.length;
      } else {
        out += MARKER;
        cursor = idx + MARKER.length;
      }
    }
  };
};
