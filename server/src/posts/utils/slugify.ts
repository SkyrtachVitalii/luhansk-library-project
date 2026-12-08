const UKRAINIAN_TRANSLIT_MAP: Readonly<Record<string, string>> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'h',
  ґ: 'g',
  д: 'd',
  е: 'e',
  є: 'ye',
  ж: 'zh',
  з: 'z',
  и: 'y',
  і: 'i',
  ї: 'yi',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ю: 'yu',
  я: 'ya',
  ё: 'yo',
  э: 'e',
  ы: 'y',
  ь: '',
  ъ: '',
  "'": '',
  '’': '',
  '`': '',
};

const MAX_SLUG_LENGTH = 120;

/**
 * Транслітерує заголовок (зокрема українською) у безпечний URL-slug.
 * Гарантує нечислове значення (префікс `post-`), щоб виключити колізію
 * маршруту `/article/:slug` з числовим архівним `oldId`.
 */
export function slugifyPostTitle(input: string): string {
  const lower = input.trim().toLowerCase();
  let transliterated = '';

  for (const char of lower) {
    transliterated += UKRAINIAN_TRANSLIT_MAP[char] ?? char;
  }

  let slug = transliterated
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_SLUG_LENGTH)
    .replace(/-+$/g, '');

  if (!slug) {
    return 'post';
  }

  if (/^\d+$/.test(slug)) {
    slug = `post-${slug}`.slice(0, MAX_SLUG_LENGTH);
  }

  return slug;
}
