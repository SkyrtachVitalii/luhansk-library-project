import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import CardCoverStudio, { PostMetaState } from './CardCoverStudio';

jest.mock('@/components/PostSlider/PostSlider', () => {
  return function MockPostSlider({
    slides,
    variant,
  }: {
    slides: Array<{ url: string }>;
    variant?: string;
  }) {
    return (
      <div
        data-testid="studio-preview-slider"
        data-count={slides.length}
        data-variant={variant}
      />
    );
  };
});

jest.mock('../api/posts', () => ({
  adminPostsApi: {
    uploadMedia: jest.fn(),
  },
}));

const initialState: PostMetaState = {
  title: 'Анонс події',
  slug: 'anons-podiyi',
  shortDescription: 'Короткий анонс',
  category: 'news',
  lang: 'uk',
  status: 'published',
  showOnHome: true,
  publishedAtLocal: '',
  author: 'Редакція',
  tags: ['новини'],
  coverConfig: {
    mode: 'none',
    showInList: true,
    showInPost: true,
  },
};

describe('CardCoverStudio', () => {
  it('allows switching cover mode to slider, adding slide URL, and updating tags', () => {
    const onChange = jest.fn();

    render(
      <CardCoverStudio
        value={initialState}
        onChange={onChange}
        onSlugManualEdit={jest.fn()}
        onGenerateExcerpt={jest.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Слайдер (Swiper)' }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        coverConfig: expect.objectContaining({ mode: 'slider' }) as Record<
          string,
          unknown
        >,
      }),
    );

    fireEvent.change(screen.getByPlaceholderText('Додати тег...'), {
      target: { value: 'виставка' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Додати' }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        tags: ['новини', 'виставка'],
      }),
    );
  });

  it('renders live card preview with slider when slider mode has slides', () => {
    render(
      <CardCoverStudio
        value={{
          ...initialState,
          coverConfig: {
            mode: 'slider',
            showInList: true,
            showInPost: true,
            slides: [{ url: 'https://res.cloudinary.com/demo/image/upload/1.jpg' }],
          },
        }}
        onChange={jest.fn()}
        onSlugManualEdit={jest.fn()}
        onGenerateExcerpt={jest.fn()}
      />,
    );

    expect(screen.getByTestId('studio-preview-slider')).toHaveAttribute(
      'data-count',
      '1',
    );
  });

  it('allows switching between immediate publishing and scheduled/custom date-time', () => {
    const onChange = jest.fn();

    const { rerender } = render(
      <CardCoverStudio
        value={initialState}
        onChange={onChange}
        onSlugManualEdit={jest.fn()}
        onGenerateExcerpt={jest.fn()}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'За розкладом або своя дата' }),
    );
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({
        publishedAtLocal: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/) as string,
      }),
    );

    rerender(
      <CardCoverStudio
        value={{ ...initialState, publishedAtLocal: '2099-05-01T10:30' }}
        onChange={onChange}
        onSlugManualEdit={jest.fn()}
        onGenerateExcerpt={jest.fn()}
      />,
    );

    const dtInput = screen.getByLabelText('Дата та час публікації');
    expect(dtInput).toHaveValue('2099-05-01T10:30');

    fireEvent.change(dtInput, { target: { value: '2099-05-02T14:45' } });
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ publishedAtLocal: '2099-05-02T14:45' }),
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Одразу (поточний час)' }),
    );
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ publishedAtLocal: '' }),
    );
  });
});
