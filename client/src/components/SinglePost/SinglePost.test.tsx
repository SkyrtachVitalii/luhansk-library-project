import React from 'react';
import { render, screen } from '@testing-library/react';
import SinglePost from './SinglePost';
import { IPost } from '@/types';

jest.mock('../SingleOldPost/SingleOldPost', () => {
  return function MockSingleOldPost({ post }: { post: IPost }) {
    return <div data-testid="single-old-post">{post.title}</div>;
  };
});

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
        data-testid="hero-post-slider"
        data-count={slides.length}
        data-variant={variant}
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

describe('SinglePost', () => {
  it('renders modern Tiptap post with hero slider, content blocks, and clickable tags', () => {
    const post: IPost = {
      id: 10,
      slug: 'modern-post',
      title: 'Сучасна новина',
      shortDescription: 'Короткий опис',
      content: 'Сучасна новина',
      contentFormat: 'tiptap_json',
      contentJson: {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: 'Абзац сучасного поста.' }],
          },
        ],
      },
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/1.jpg',
      coverConfig: {
        mode: 'slider',
        showInPost: true,
        slides: [
          { url: 'https://res.cloudinary.com/demo/image/upload/1.jpg' },
          { url: 'https://res.cloudinary.com/demo/image/upload/2.jpg' },
        ],
      },
      category: 'news',
      lang: 'uk',
      viewsCount: 0,
      tags: ['подія'],
      author: 'Редакція',
      createdAt: '2026-12-08T10:00:00.000Z',
      updatedAt: '2026-12-08T10:00:00.000Z',
      oldId: null,
    };

    render(<SinglePost post={post} />);

    expect(screen.getByText('Сучасна новина')).toBeInTheDocument();
    expect(screen.getByTestId('hero-post-slider')).toHaveAttribute(
      'data-variant',
      'hero',
    );
    expect(screen.getByText('Абзац сучасного поста.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '#подія' })).toHaveAttribute(
      'href',
      '/tag/%D0%BF%D0%BE%D0%B4%D1%96%D1%8F',
    );
  });

  it('delegates legacy_html posts to SingleOldPost', () => {
    const legacyPost: IPost = {
      id: 1,
      title: 'Старий пост',
      shortDescription: '',
      content: '<p>Legacy</p>',
      contentFormat: 'legacy_html',
      imageUrl: '',
      category: 'news',
      lang: 'uk',
      viewsCount: 0,
      tags: ['archive'],
      author: 'Archive',
      createdAt: '2020-01-01T00:00:00.000Z',
      updatedAt: '2020-01-01T00:00:00.000Z',
      oldId: 55,
    };

    render(<SinglePost post={legacyPost} />);
    expect(screen.getByTestId('single-old-post')).toHaveTextContent(
      'Старий пост',
    );
  });
});
