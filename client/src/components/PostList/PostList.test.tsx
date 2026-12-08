import React from 'react';
import { render, screen } from '@testing-library/react';
import PostList from './PostList';
import { IPost } from '@/types';

jest.mock('../PostSlider/PostSlider', () => {
  return function MockPostSlider({
    slides,
    variant,
  }: {
    slides: Array<{ url: string }>;
    variant?: string;
  }) {
    return (
      <div
        data-testid="card-post-slider"
        data-count={slides.length}
        data-variant={variant}
      />
    );
  };
});

jest.mock('../SafeHTML/SafeHTML', () => {
  return function MockSafeHTML({ html }: { html: string }) {
    return <div data-testid="safe-html">{html}</div>;
  };
});

jest.mock('next/image', () => {
  return function MockImage({ src, alt }: { src: string; alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  };
});

const basePost: IPost = {
  id: 1,
  slug: 'vystavka-2026',
  title: 'Книжкова виставка 2026',
  shortDescription: 'Запрошуємо на відкриття оновленої експозиції.',
  content: 'Повний текст',
  contentFormat: 'tiptap_json',
  imageUrl: 'https://res.cloudinary.com/demo/image/upload/cover1.jpg',
  coverConfig: {
    mode: 'slider',
    effect: 'fade',
    showInList: true,
    showInPost: true,
    slides: [
      { url: 'https://res.cloudinary.com/demo/image/upload/cover1.jpg' },
      { url: 'https://res.cloudinary.com/demo/image/upload/cover2.jpg' },
    ],
  },
  category: 'news',
  lang: 'uk',
  viewsCount: 0,
  tags: ['виставка', 'новини'],
  author: 'ЛОУНБ',
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z',
  oldId: null,
};

describe('PostList', () => {
  it('renders PostSlider in card when coverConfig.mode is slider and links to slug + tags', () => {
    render(<PostList posts={[basePost]} />);

    expect(screen.getByTestId('card-post-slider')).toHaveAttribute(
      'data-count',
      '2',
    );
    expect(
      screen.getByText('Запрошуємо на відкриття оновленої експозиції.'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Книжкова виставка 2026' }),
    ).toHaveAttribute('href', '/article/vystavka-2026');
    expect(screen.getByRole('link', { name: '#виставка' })).toHaveAttribute(
      'href',
      '/tag/%D0%B2%D0%B8%D1%81%D1%82%D0%B0%D0%B2%D0%BA%D0%B0',
    );
  });

  it('hides banner when coverConfig.mode is none or showInList is false', () => {
    render(
      <PostList
        posts={[
          {
            ...basePost,
            id: 2,
            coverConfig: { mode: 'none', showInList: true },
            imageUrl: '',
          },
        ]}
      />,
    );

    expect(screen.queryByTestId('card-post-slider')).toBeNull();
    expect(screen.queryByText('Немає зображення')).toBeNull();
  });

  it('keeps SafeHTML rendering for legacy archived posts', () => {
    render(
      <PostList
        posts={[
          {
            ...basePost,
            id: 3,
            oldId: 105,
            slug: null,
            contentFormat: 'legacy_html',
            coverConfig: null,
            tags: ['archive', 'news'],
            shortDescription: '<p>Архівний анонс</p>',
          },
        ]}
      />,
    );

    expect(screen.getByTestId('safe-html')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Книжкова виставка 2026' }),
    ).toHaveAttribute('href', '/article/105');
    expect(screen.queryByRole('link', { name: '#archive' })).toBeNull();
  });
});
