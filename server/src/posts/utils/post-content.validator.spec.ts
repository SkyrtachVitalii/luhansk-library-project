import { BadRequestException } from '@nestjs/common';
import {
  extractPlainTextFromTiptap,
  isSafeUrl,
  isValidYoutubeUrl,
  resolveCoverImageUrl,
  validateAndNormalizeCoverConfig,
  validateAndNormalizeTiptapDoc,
} from './post-content.validator';
import { slugifyPostTitle } from './slugify';

describe('post-content.validator & slugify', () => {
  describe('slugifyPostTitle', () => {
    it('transliterates Ukrainian text into URL-safe slug', () => {
      expect(slugifyPostTitle('Книжкова виставка "Слово України" 2026!')).toBe(
        'knyzhkova-vystavka-slovo-ukrayiny-2026',
      );
    });

    it('adds post- prefix for purely numeric input to avoid collision with oldId', () => {
      expect(slugifyPostTitle('2026')).toBe('post-2026');
      expect(slugifyPostTitle('   ')).toBe('post');
    });
  });

  describe('isSafeUrl & isValidYoutubeUrl', () => {
    it('allows http, https, relative paths, and optional mailto/tel', () => {
      expect(isSafeUrl('https://library.lg.ua/news')).toBe(true);
      expect(isSafeUrl('/article/123')).toBe(true);
      expect(isSafeUrl('mailto:info@library.lg.ua', true)).toBe(true);
      expect(isSafeUrl('mailto:info@library.lg.ua', false)).toBe(false);
    });

    it('blocks javascript:, data:, vbscript:, and protocol-relative // URLs', () => {
      expect(isSafeUrl('javascript:alert(1)', true)).toBe(false);
      expect(isSafeUrl('data:text/html,<script>', false)).toBe(false);
      expect(isSafeUrl('//evil.example/payload', false)).toBe(false);
    });

    it('validates YouTube hostnames', () => {
      expect(
        isValidYoutubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
      ).toBe(true);
      expect(isValidYoutubeUrl('https://youtu.be/dQw4w9WgXcQ')).toBe(true);
      expect(isValidYoutubeUrl('https://evil.example/watch?v=1')).toBe(false);
    });
  });

  describe('validateAndNormalizeTiptapDoc', () => {
    it('accepts valid Tiptap document with custom blocks and extracts text', () => {
      const doc = validateAndNormalizeTiptapDoc({
        type: 'doc',
        content: [
          {
            type: 'heading',
            attrs: { level: 2, animation: 'fade-up' },
            content: [{ type: 'text', text: 'Заголовок статті' }],
          },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Корисне ' },
              {
                type: 'text',
                text: 'посилання',
                marks: [
                  {
                    type: 'link',
                    attrs: { href: 'https://library.lg.ua' },
                  },
                ],
              },
            ],
          },
          {
            type: 'inlineSlider',
            attrs: {
              effect: 'coverflow',
              autoplay: true,
              autoplayDelayMs: 3000,
              slides: [
                {
                  url: 'https://res.cloudinary.com/demo/image/upload/a.jpg',
                  caption: 'Слайд 1',
                },
              ],
            },
          },
        ],
      });

      expect(doc.type).toBe('doc');
      expect(extractPlainTextFromTiptap(doc, 100)).toBe(
        'Заголовок статті Корисне посилання',
      );
    });

    it('rejects unknown node types and unsafe javascript: links', () => {
      expect(() =>
        validateAndNormalizeTiptapDoc({
          type: 'doc',
          content: [{ type: 'scriptTag' }],
        }),
      ).toThrow(BadRequestException);

      expect(() =>
        validateAndNormalizeTiptapDoc({
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                {
                  type: 'text',
                  text: 'XSS',
                  marks: [
                    { type: 'link', attrs: { href: 'javascript:alert(1)' } },
                  ],
                },
              ],
            },
          ],
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('validateAndNormalizeCoverConfig', () => {
    it('validates slider cover and resolves first slide as imageUrl', () => {
      const cover = validateAndNormalizeCoverConfig({
        mode: 'slider',
        effect: 'fade',
        autoplay: true,
        autoplayDelayMs: 4000,
        slides: [
          { url: 'https://res.cloudinary.com/demo/image/upload/1.jpg' },
          { url: 'https://res.cloudinary.com/demo/image/upload/2.jpg' },
        ],
      });

      expect(cover?.mode).toBe('slider');
      expect(cover?.showInList).toBe(true);
      expect(cover?.showInPost).toBe(true);
      expect(resolveCoverImageUrl(cover)).toBe(
        'https://res.cloudinary.com/demo/image/upload/1.jpg',
      );
    });

    it('throws when slider mode has no slides', () => {
      expect(() =>
        validateAndNormalizeCoverConfig({ mode: 'slider', slides: [] }),
      ).toThrow(BadRequestException);
    });
  });
});
