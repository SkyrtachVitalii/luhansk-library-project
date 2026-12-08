import React from 'react';
import { render, screen } from '@testing-library/react';
import SingleOldPost from './SingleOldPost';
import { IPost } from '@/types';

jest.mock('isomorphic-dompurify', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const createDOMPurify = require('dompurify') as (win: Window) => {
    sanitize: (dirty: string, cfg?: Record<string, unknown>) => string;
  };
  return {
    __esModule: true,
    default: createDOMPurify(window),
  };
});

jest.mock('../OldCarousel/OldCarousel', () => {
  return function MockOldCarousel({ images }: { images: string[] }) {
    return (
      <div data-testid="old-carousel" data-count={images.length}>
        {images.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="slide" />
        ))}
      </div>
    );
  };
});

const makePost = (content: string): IPost => ({
  id: 1,
  title: 'Архівна стаття',
  shortDescription: '',
  content,
  imageUrl: '',
  category: 'news',
  lang: 'uk',
  viewsCount: 0,
  tags: ['archive'],
  author: 'Archive',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
  oldId: 100,
});

describe('SingleOldPost', () => {
  it('sanitizes XSS vectors such as script tags, event handlers, and javascript URLs', () => {
    const dirtyHtml = `
      <p>Безпечний текст</p>
      <script>window.__xss = true;</script>
      <img src="https://res.cloudinary.com/demo/image/upload/a.jpg" onerror="alert(1)" alt="cover" />
      <a href="javascript:alert(2)">Bad Link</a>
    `;

    const { container } = render(<SingleOldPost post={makePost(dirtyHtml)} />);

    expect(screen.getByText('Безпечний текст')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();

    const img = container.querySelector('img');
    expect(img).not.toBeNull();
    expect(img?.getAttribute('onerror')).toBeNull();

    const link = screen.getByText('Bad Link');
    expect(link.getAttribute('href')).toBeNull();
  });

  it('preserves carousel| markers and renders OldCarousel', () => {
    const carouselHtml =
      '<p>carousel|<img src="https://res.cloudinary.com/demo/image/upload/1.jpg" /><img src="https://res.cloudinary.com/demo/image/upload/2.jpg" />|carousel</p>';

    render(<SingleOldPost post={makePost(carouselHtml)} />);

    const carousel = screen.getByTestId('old-carousel');
    expect(carousel).toHaveAttribute('data-count', '2');
  });

  it('preserves Bootstrap .carousel class and renders OldCarousel', () => {
    const bootstrapCarousel =
      '<div class="carousel slide"><img src="https://res.cloudinary.com/demo/image/upload/b1.jpg" /></div>';

    render(<SingleOldPost post={makePost(bootstrapCarousel)} />);

    const carousel = screen.getByTestId('old-carousel');
    expect(carousel).toHaveAttribute('data-count', '1');
  });
});
