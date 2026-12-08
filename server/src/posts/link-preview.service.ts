import { BadRequestException, Injectable } from '@nestjs/common';
import dns from 'node:dns';
import net from 'node:net';
import { isSafeUrl } from './utils/post-content.validator';

export interface LinkPreviewResult {
  url: string;
  title: string;
  description: string;
  image: string;
  siteName: string;
}

const REQUEST_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const MAX_RESPONSE_BYTES = 512 * 1024;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number(part));
  if (
    parts.length !== 4 ||
    parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)
  ) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase();
  if (!normalized) return true;

  if (net.isIPv4(normalized)) {
    return isPrivateIpv4(normalized);
  }

  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    // IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1 or ::ffff:7f00:1
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) {
        return isPrivateIpv4(mapped);
      }
      return true;
    }
    const firstHextetHex = normalized.split(':')[0];
    const firstHextet = Number.parseInt(firstHextetHex || '0', 16);
    if ((firstHextet & 0xfe00) === 0xfc00) return true; // ULA fc00::/7
    if ((firstHextet & 0xffc0) === 0xfe80) return true; // Link-local fe80::/10
    if ((firstHextet & 0xff00) === 0xff00) return true; // Multicast ff00::/8
    return false;
  }

  return true;
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, dec: string) =>
      String.fromCodePoint(Number(dec)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_match, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .trim();
}

function extractMetaContent(html: string, keys: string[]): string {
  const metaTagRegex = /<meta\s+[^>]*>/gi;
  let match: RegExpExecArray | null;

  while ((match = metaTagRegex.exec(html)) !== null) {
    const tag = match[0];
    const attrMatch = tag.match(
      /(?:property|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/i,
    );
    const attrKey = (attrMatch?.[1] ?? attrMatch?.[2] ?? '').toLowerCase();
    if (!keys.includes(attrKey)) continue;

    const contentMatch = tag.match(/content\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const content = contentMatch?.[1] ?? contentMatch?.[2] ?? '';
    if (content.trim()) {
      return decodeHtmlEntities(content);
    }
  }

  return '';
}

function extractHtmlTitle(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!titleMatch?.[1]) return '';
  return decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' '));
}

async function assertPublicUrlTarget(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BadRequestException('Невалідний URL для попереднього перегляду');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new BadRequestException('Дозволені лише протоколи http та https');
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.local')) {
    throw new BadRequestException('Заборонений локальний або внутрішній хост');
  }

  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new BadRequestException(
        'Заборонено звернення до приватної IP-адреси',
      );
    }
    return parsed;
  }

  let records: dns.LookupAddress[];
  try {
    records = await dns.promises.lookup(hostname, { all: true });
  } catch {
    throw new BadRequestException('Не вдалося визначити DNS-адресу хоста');
  }

  if (
    !records.length ||
    records.some((entry) => isPrivateOrReservedIp(entry.address))
  ) {
    throw new BadRequestException('Заборонено звернення до приватної мережі');
  }

  return parsed;
}

async function readResponseUpToLimit(
  response: Response,
  maxBytes: number,
): Promise<string> {
  if (!response.body) {
    return (await response.text()).slice(0, maxBytes);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    const remaining = maxBytes - total;
    if (remaining <= 0) {
      await reader.cancel();
      break;
    }

    if (value.byteLength > remaining) {
      chunks.push(value.subarray(0, remaining));
      total += remaining;
      await reader.cancel();
      break;
    }

    chunks.push(value);
    total += value.byteLength;
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

@Injectable()
export class LinkPreviewService {
  async fetchPreview(rawUrl: string): Promise<LinkPreviewResult> {
    let currentUrl = await assertPublicUrlTarget(rawUrl);

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      let response: Response;
      try {
        response = await fetch(currentUrl.toString(), {
          method: 'GET',
          redirect: 'manual',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
          headers: {
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'User-Agent':
              'LuhanskLibraryPortalBot/1.0 (+https://library.lg.ua)',
          },
        });
      } catch {
        throw new BadRequestException(
          'Не вдалося завантажити сторінку за вказаним посиланням',
        );
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || hop === MAX_REDIRECTS) {
          throw new BadRequestException(
            'Перевищено ліміт перенаправлень для посилання',
          );
        }
        const nextUrl = new URL(location, currentUrl).toString();
        currentUrl = await assertPublicUrlTarget(nextUrl);
        continue;
      }

      if (!response.ok) {
        throw new BadRequestException(
          `Сторінка відповіла зі статусом ${response.status}`,
        );
      }

      const contentType = (
        response.headers.get('content-type') ?? ''
      ).toLowerCase();
      if (
        !contentType.includes('text/html') &&
        !contentType.includes('application/xhtml+xml')
      ) {
        return {
          url: currentUrl.toString(),
          title: currentUrl.hostname,
          description: '',
          image: '',
          siteName: currentUrl.hostname,
        };
      }

      const html = await readResponseUpToLimit(response, MAX_RESPONSE_BYTES);
      const title =
        extractMetaContent(html, ['og:title', 'twitter:title']) ||
        extractHtmlTitle(html) ||
        currentUrl.hostname;
      const description = extractMetaContent(html, [
        'og:description',
        'twitter:description',
        'description',
      ]);
      const rawImage = extractMetaContent(html, ['og:image', 'twitter:image']);
      const siteName =
        extractMetaContent(html, ['og:site_name']) || currentUrl.hostname;

      let resolvedImage = '';
      if (rawImage) {
        try {
          const candidate = new URL(rawImage, currentUrl).toString();
          if (isSafeUrl(candidate, false)) {
            resolvedImage = candidate;
          }
        } catch {
          resolvedImage = '';
        }
      }

      return {
        url: currentUrl.toString(),
        title: title.slice(0, 300),
        description: description.slice(0, 600),
        image: resolvedImage,
        siteName: siteName.slice(0, 120),
      };
    }

    throw new BadRequestException('Не вдалося отримати метадані посилання');
  }
}
