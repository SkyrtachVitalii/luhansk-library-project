import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PostEditorWorkspace from './PostEditorWorkspace';
import { adminPostsApi } from '../api/posts';
import type { IPost } from '@/types';

const replaceMock = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

jest.mock('../editor/components/PostEditorCanvas', () => {
  return function MockPostEditorCanvas() {
    return <div data-testid="post-editor-canvas" />;
  };
});

jest.mock('@/components/SinglePost/SinglePost', () => {
  return function MockSinglePost() {
    return <div data-testid="single-post-preview" />;
  };
});

jest.mock('@/components/SafeHTML/SafeHTML', () => {
  return function MockSafeHTML({ html }: { html: string }) {
    return <div data-testid="safe-html">{html}</div>;
  };
});

jest.mock('@/components/PostSlider/PostSlider', () => {
  return function MockPostSlider() {
    return <div data-testid="mock-post-slider" />;
  };
});

jest.mock('../api/posts', () => ({
  adminPostsApi: {
    createPost: jest.fn(),
    updatePost: jest.fn(),
    uploadMedia: jest.fn(),
    fetchLinkPreview: jest.fn(),
  },
}));

describe('PostEditorWorkspace', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('switches publish button to schedule mode for future date and hides live link in success banner', async () => {
    const scheduledPost: IPost = {
      id: 77,
      slug: 'scheduled-news',
      title: 'Майбутній захід',
      shortDescription: '',
      content: 'Текст',
      contentFormat: 'tiptap_json',
      imageUrl: '',
      category: 'news',
      lang: 'uk',
      status: 'published',
      showOnHome: true,
      viewsCount: 0,
      tags: [],
      author: 'Редактор',
      publishedAt: '2099-05-01T10:30:00.000Z',
      createdAt: '2026-12-08T10:00:00.000Z',
      updatedAt: '2026-12-08T10:00:00.000Z',
      oldId: null,
    };

    (adminPostsApi.createPost as jest.Mock).mockResolvedValue(scheduledPost);

    render(<PostEditorWorkspace mode="create" />);

    fireEvent.change(screen.getByLabelText('Заголовок публікації'), {
      target: { value: 'Майбутній захід' },
    });

    // Open Card & Cover tab via schedule pill in header
    fireEvent.click(screen.getByRole('button', { name: /Запланувати\.\.\./i }));
    fireEvent.click(
      screen.getByRole('button', { name: 'За розкладом або своя дата' }),
    );
    fireEvent.change(screen.getByLabelText('Дата та час публікації'), {
      target: { value: '2099-05-01T10:30' },
    });

    const scheduleBtn = screen.getByRole('button', {
      name: 'Запланувати публікацію',
    });
    expect(scheduleBtn).toBeInTheDocument();

    fireEvent.click(scheduleBtn);

    await waitFor(() => {
      expect(adminPostsApi.createPost).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Майбутній захід',
          status: 'published',
          publishedAt: new Date(2099, 4, 1, 10, 30, 0, 0).toISOString(),
        }),
      );
    });

    expect(
      await screen.findByText(/Публікацію заплановано на/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Відкрити на сайті/i }),
    ).not.toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith('/admin/edit-post/77');
  });

  it('preserves selected publishedAt when saving as draft', async () => {
    const initialDraft: IPost = {
      id: 88,
      slug: 'draft-with-date',
      title: 'Чернетка з розкладом',
      shortDescription: '',
      content: 'Текст',
      contentFormat: 'tiptap_json',
      imageUrl: '',
      category: 'news',
      lang: 'uk',
      status: 'draft',
      showOnHome: true,
      viewsCount: 0,
      tags: [],
      author: 'Редактор',
      publishedAt: '2099-06-15T09:00:00.000Z',
      createdAt: '2026-12-08T10:00:00.000Z',
      updatedAt: '2026-12-08T10:00:00.000Z',
      oldId: null,
    };

    (adminPostsApi.updatePost as jest.Mock).mockResolvedValue(initialDraft);

    render(<PostEditorWorkspace mode="edit" initialPost={initialDraft} />);

    fireEvent.click(
      screen.getByRole('button', { name: 'Зберегти як чернетку' }),
    );

    await waitFor(() => {
      expect(adminPostsApi.updatePost).toHaveBeenCalledWith(
        88,
        expect.objectContaining({
          status: 'draft',
          publishedAt: '2099-06-15T09:00:00.000Z',
        }),
      );
    });

    expect(
      await screen.findByText(/Публікацію збережено як чернетку/i),
    ).toBeInTheDocument();
  });
});
