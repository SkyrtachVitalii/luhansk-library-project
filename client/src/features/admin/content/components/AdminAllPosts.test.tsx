import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminAllPosts from './AdminAllPosts';
import { adminPostsApi } from '../api/posts';
import { IPost } from '@/types';

const pushMock = jest.fn();
const refreshMock = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

jest.mock('../api/posts', () => ({
  adminPostsApi: {
    updatePost: jest.fn(),
    deletePost: jest.fn(),
  },
}));

const samplePosts: IPost[] = [
  {
    id: 15,
    slug: 'knyzhkova-podia',
    title: 'Книжкова подія',
    shortDescription: 'Опис',
    content: 'Опис',
    contentFormat: 'tiptap_json',
    imageUrl: '',
    coverConfig: { mode: 'slider', slides: [{ url: 'https://res.cloudinary.com/demo/image/upload/1.jpg' }] },
    category: 'news',
    lang: 'uk',
    status: 'draft',
    viewsCount: 0,
    tags: ['новини'],
    author: 'Менеджер',
    createdAt: '2026-12-08T10:00:00.000Z',
    updatedAt: '2026-12-08T10:00:00.000Z',
    oldId: null,
  },
];

describe('AdminAllPosts', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders edit link and format/media badges', () => {
    render(
      <AdminAllPosts
        initialPosts={samplePosts}
        currentPage={1}
        totalPages={1}
        totalPosts={1}
        initialFilters={{ search: '', category: '', status: 'all', lang: '' }}
      />,
    );

    expect(screen.getByText('Блоковий')).toBeInTheDocument();
    expect(screen.getByText('Слайдер')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Редагувати/i })).toHaveAttribute(
      'href',
      '/admin/edit-post/15',
    );
  });

  it('navigates with search query parameters when submitting filters', () => {
    render(
      <AdminAllPosts
        initialPosts={samplePosts}
        currentPage={1}
        totalPages={1}
        totalPosts={1}
        initialFilters={{ search: '', category: '', status: 'all', lang: '' }}
      />,
    );

    fireEvent.change(screen.getByLabelText('Пошук постів'), {
      target: { value: 'виставка' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Застосувати' }));

    expect(pushMock).toHaveBeenCalledWith(
      '/admin/all-posts?search=%D0%B2%D0%B8%D1%81%D1%82%D0%B0%D0%B2%D0%BA%D0%B0',
    );
  });

  it('toggles status and deletes post after confirmation', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    (adminPostsApi.updatePost as jest.Mock).mockResolvedValue({
      ...samplePosts[0],
      status: 'published',
    });
    (adminPostsApi.deletePost as jest.Mock).mockResolvedValue({
      message: 'Deleted',
      deletedId: 15,
    });

    render(
      <AdminAllPosts
        initialPosts={samplePosts}
        currentPage={1}
        totalPages={1}
        totalPosts={1}
        initialFilters={{ search: '', category: '', status: 'all', lang: '' }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Чернетка' }));
    await waitFor(() => {
      expect(adminPostsApi.updatePost).toHaveBeenCalledWith(15, {
        status: 'published',
      });
    });

    fireEvent.click(screen.getByLabelText('Видалити Книжкова подія'));
    await waitFor(() => {
      expect(adminPostsApi.deletePost).toHaveBeenCalledWith(15);
    });

    confirmSpy.mockRestore();
  });
});
