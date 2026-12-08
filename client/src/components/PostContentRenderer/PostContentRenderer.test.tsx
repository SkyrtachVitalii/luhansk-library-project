import React from 'react';
import { render, screen } from '@testing-library/react';
import PostContentRenderer from './PostContentRenderer';
import { TiptapDoc } from '@/types';

jest.mock('../PostSlider/PostSlider', () => {
  return function MockPostSlider({
    slides,
    effect,
  }: {
    slides: Array<{ url: string }>;
    effect?: string;
  }) {
    return (
      <div
        data-testid="inline-post-slider"
        data-count={slides.length}
        data-effect={effect}
      />
    );
  };
});

jest.mock('next/image', () => {
  return function MockImage({ src, alt }: { src: string; alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  };
});

describe('PostContentRenderer', () => {
  it('renders rich typography, tables, YouTube nocookie embed, custom blocks, and inline slider', () => {
    const doc: TiptapDoc = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 2, textAlign: 'center', animation: 'fade-up' },
          content: [{ type: 'text', text: 'Головний заголовок' }],
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Кольоровий текст',
              marks: [
                {
                  type: 'textStyle',
                  attrs: { fontSize: '20px', color: '#9f0000' },
                },
              ],
            },
          ],
        },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableHeader',
                  content: [
                    {
                      type: 'paragraph',
                      content: [{ type: 'text', text: 'Колонка 1' }],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          type: 'youtube',
          attrs: { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
        },
        {
          type: 'inlineSlider',
          attrs: {
            effect: 'fade',
            slides: [
              { url: 'https://res.cloudinary.com/demo/image/upload/a.jpg' },
              { url: 'https://res.cloudinary.com/demo/image/upload/b.jpg' },
            ],
          },
        },
        {
          type: 'linkPreview',
          attrs: {
            url: 'https://library.lg.ua',
            title: 'Портал ЛОУНБ',
            description: 'Офіційна сторінка',
            siteName: 'library.lg.ua',
          },
        },
        {
          type: 'callout',
          attrs: { variant: 'tip' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Порада читачам' }],
            },
          ],
        },
        {
          type: 'accordion',
          attrs: { title: 'Умови участі' },
          content: [
            {
              type: 'paragraph',
              content: [{ type: 'text', text: 'Вхід вільний' }],
            },
          ],
        },
        {
          type: 'ctaButton',
          attrs: {
            label: 'Зареєструватися',
            href: 'https://library.lg.ua/register',
            variant: 'primary',
          },
        },
        {
          type: 'documentCard',
          attrs: {
            url: 'https://res.cloudinary.com/demo/raw/upload/doc.pdf',
            title: 'Програма заходу',
            fileLabel: 'PDF',
          },
        },
      ],
    };

    const { container } = render(<PostContentRenderer doc={doc} />);

    expect(screen.getByText('Головний заголовок')).toBeInTheDocument();
    expect(screen.getByText('Кольоровий текст')).toHaveStyle({
      fontSize: '20px',
    });
    expect(screen.getByText('Колонка 1')).toBeInTheDocument();

    const iframe = container.querySelector('iframe');
    expect(iframe?.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );

    const slider = screen.getByTestId('inline-post-slider');
    expect(slider).toHaveAttribute('data-count', '2');
    expect(slider).toHaveAttribute('data-effect', 'fade');

    expect(screen.getByText('Портал ЛОУНБ')).toBeInTheDocument();
    expect(screen.getByText('Порада читачам')).toBeInTheDocument();
    expect(screen.getByText('Умови участі')).toBeInTheDocument();
    expect(screen.getByText('Зареєструватися')).toHaveAttribute(
      'href',
      'https://library.lg.ua/register',
    );
    expect(screen.getByText('Програма заходу')).toBeInTheDocument();
  });

  it('strips unsafe javascript: links and blocks non-YouTube iframes', () => {
    const doc: TiptapDoc = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Небезпечний лінк',
              marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
            },
          ],
        },
        {
          type: 'youtube',
          attrs: { src: 'https://evil.example/embed/123' },
        },
        {
          type: 'ctaButton',
          attrs: { label: 'Bad CTA', href: 'javascript:alert(2)' },
        },
      ],
    };

    const { container } = render(<PostContentRenderer doc={doc} />);

    const textEl = screen.getByText('Небезпечний лінк');
    expect(textEl.closest('a')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(screen.queryByText('Bad CTA')).toBeNull();
  });
});
