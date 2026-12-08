import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import MediaLibraryModal from './MediaLibraryModal';
import { adminMediaApi } from '../api/media';

jest.mock('../api/media', () => ({
  MediaInUseError: class extends Error {},
  adminMediaApi: {
    getMedia: jest.fn(),
  },
}));

describe('MediaLibraryModal', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (adminMediaApi.getMedia as jest.Mock).mockResolvedValue({
      data: [
        {
          id: 5,
          publicId: 'news/photo',
          url: 'https://res.cloudinary.com/demo/image/upload/photo.jpg',
          resourceType: 'image',
          mimeType: 'image/jpeg',
          originalName: 'photo.jpg',
          folder: 'news',
          bytes: 5000,
          width: 800,
          height: 600,
          alt: null,
          uploadedById: 1,
          createdAt: '2026-12-08T10:00:00.000Z',
        },
      ],
      currentPage: 1,
      numberOfPages: 1,
      totalItems: 1,
      folders: ['news'],
    });
  });

  it('renders dialog when open, returns picked asset on confirm, and closes on Escape', async () => {
    const onClose = jest.fn();
    const onSelect = jest.fn();

    render(
      <MediaLibraryModal
        isOpen={true}
        onClose={onClose}
        selectionMode="single"
        defaultType="image"
        onSelect={onSelect}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Медіатека' })).toBeInTheDocument();
    await screen.findByText('photo.jpg');

    fireEvent.click(screen.getByText('photo.jpg'));
    fireEvent.click(screen.getByRole('button', { name: /Вставити обрані \(1\)/i }));

    expect(onSelect).toHaveBeenCalledWith([
      expect.objectContaining({ id: 5, originalName: 'photo.jpg' }),
    ]);
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('does not render when isOpen=false', () => {
    render(
      <MediaLibraryModal
        isOpen={false}
        onClose={jest.fn()}
        selectionMode="single"
        onSelect={jest.fn()}
      />,
    );

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes when clicking the close button and renders sync button for admin', async () => {
    const onClose = jest.fn();

    render(
      <MediaLibraryModal
        isOpen={true}
        onClose={onClose}
        selectionMode="single"
        isAdmin={true}
        onSelect={jest.fn()}
      />,
    );

    await screen.findByText('photo.jpg');

    expect(
      screen.getByRole('button', { name: /Синхронізувати з Cloudinary/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Закрити медіатеку' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('detects admin role from /api/auth/me when isAdmin prop is omitted', async () => {
    const originalFetch = global.fetch;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ user: { role: 'admin' }, isAuthenticated: true }),
    }) as unknown as typeof fetch;

    try {
      render(
        <MediaLibraryModal
          isOpen={true}
          onClose={jest.fn()}
          selectionMode="single"
          onSelect={jest.fn()}
        />,
      );

      expect(
        await screen.findByRole('button', {
          name: /Синхронізувати з Cloudinary/i,
        }),
      ).toBeInTheDocument();
    } finally {
      global.fetch = originalFetch;
    }
  });
});
