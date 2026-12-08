import React from 'react';
import { render, screen } from '@testing-library/react';
import PostSlider from './PostSlider';

jest.mock('swiper/css', () => ({}));
jest.mock('swiper/css/navigation', () => ({}));
jest.mock('swiper/css/pagination', () => ({}));
jest.mock('swiper/css/effect-fade', () => ({}));
jest.mock('swiper/css/effect-coverflow', () => ({}));
jest.mock('swiper/css/effect-cards', () => ({}));

jest.mock('swiper/modules', () => ({
  A11y: {},
  Autoplay: {},
  EffectCards: {},
  EffectCoverflow: {},
  EffectFade: {},
  Keyboard: {},
  Navigation: {},
  Pagination: {},
}));

jest.mock('swiper/react', () => ({
  Swiper: ({
    children,
    effect,
  }: {
    children: React.ReactNode;
    effect?: string;
  }) => (
    <div data-testid="swiper-mock" data-effect={effect}>
      {children}
    </div>
  ),
  SwiperSlide: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="swiper-slide-mock">{children}</div>
  ),
}));

jest.mock('next/image', () => {
  return function MockImage({
    src,
    alt,
    unoptimized,
  }: {
    src: string;
    alt: string;
    unoptimized?: boolean;
  }) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        data-unoptimized={unoptimized ? 'true' : 'false'}
      />
    );
  };
});

describe('PostSlider', () => {
  it('returns null when slides array is empty', () => {
    const { container } = render(<PostSlider slides={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders single slide without Swiper overhead and enables unoptimized for non-Cloudinary URL', () => {
    render(
      <PostSlider
        slides={[
          {
            url: 'https://example.org/photo.jpg',
            alt: 'Обкладинка',
            caption: 'Підпис кадру',
          },
        ]}
        variant="card"
      />,
    );

    expect(screen.queryByTestId('swiper-mock')).toBeNull();
    const img = screen.getByAltText('Обкладинка');
    expect(img).toHaveAttribute('data-unoptimized', 'true');
    expect(screen.getByText('Підпис кадру')).toBeInTheDocument();
  });

  it('renders Swiper with multiple slides and optimizes Cloudinary images', () => {
    render(
      <PostSlider
        slides={[
          { url: 'https://res.cloudinary.com/demo/image/upload/1.jpg', alt: 'Слайд 1' },
          { url: 'https://res.cloudinary.com/demo/image/upload/2.jpg', alt: 'Слайд 2' },
        ]}
        effect="coverflow"
        variant="hero"
      />,
    );

    const swiper = screen.getByTestId('swiper-mock');
    expect(swiper).toHaveAttribute('data-effect', 'coverflow');
    expect(screen.getAllByTestId('swiper-slide-mock')).toHaveLength(2);
    expect(screen.getByAltText('Слайд 1')).toHaveAttribute(
      'data-unoptimized',
      'false',
    );
  });
});
