import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MediaLibraryPanel from './MediaLibraryPanel';
import { adminMediaApi, MediaInUseError } from '../api/media';
import { IMediaAsset } from '@/types';

jest.mock('../api/media', () => {
  class MockMediaInUseError extends Error {
    readonly usedInPosts: Array<{
      id: number;
      title: string;
      slug: string | null;
      oldId: number | null;
      status: string;
    }>;
    constructor(
      message: string,
      usedInPosts: Array<{
        id: number;
        title: string;
        slug: string | null;
        oldId: number | null;
        status: string;
      }>,
    ) {
      super(message);
      this.usedInPosts = usedInPosts;
    }
  }

  return {
    MediaInUseError: MockMediaInUseError,
    adminMediaApi: {
      getMedia: jest.fn(),
      uploadMediaAsset: jest.fn(),
      deleteMedia: jest.fn(),
      syncCloudinary: jest.fn(),
    },
  };
});

const sampleImage: IMediaAsset = {
  id: 1,
  publicId: 'news/banner_1',
  url: 'https://res.cloudinary.com/demo/image/upload/banner_1.jpg',
  resourceType: 'image',
  mimeType: 'image/jpeg',
  originalName: 'banner_1.jpg',
  folder: 'news',
  bytes: 15400,
  width: 1200,
  height: 458,
  alt: 'Банер',
  uploadedById: 1,
  createdAt: '2026-12-08T10:00:00.000Z',
};

const samplePdf: IMediaAsset = {
  id: 2,
  publicId: 'documents/report.pdf',
  url: 'https://res.cloudinary.com/demo/raw/upload/report.pdf',
  resourceType: 'raw',
  mimeType: 'application/pdf',
  originalName: 'report.pdf',
  folder: 'documents',
  bytes: 48200,
  width: null,
  height: null,
  alt: null,
  uploadedById: 1,
  createdAt: '2026-12-08T10:05:00.000Z',
};

describe('MediaLibraryPanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (adminMediaApi.getMedia as jest.Mock).mockResolvedValue({
      data: [sampleImage, samplePdf],
      currentPage: 1,
      numberOfPages: 1,
      totalItems: 2,
      folders: ['news', 'documents'],
    });
  });

  it('shows sync button only to admin and loads assets with type filtering', async () => {
    const { rerender } = render(<MediaLibraryPanel isAdmin={false} />);

    expect(await screen.findByText('banner_1.jpg')).toBeInTheDocument();
    expect(screen.getByText('report.pdf')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Синхронізувати з Cloudinary/i }),
    ).toBeNull();

    rerender(<MediaLibraryPanel isAdmin={true} />);
    expect(
      screen.getByRole('button', { name: /Синхронізувати з Cloudinary/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'PDF' }));
    await waitFor(() => {
      expect(adminMediaApi.getMedia).toHaveBeenLastCalledWith(
        expect.objectContaining({ type: 'pdf', page: 1 }),
      );
    });
  });

  it('supports multiple selection and confirms selected assets', async () => {
    const onConfirm = jest.fn();
    render(
      <MediaLibraryPanel
        selectionMode="multiple"
        onConfirmSelection={onConfirm}
      />,
    );

    await screen.findByText('banner_1.jpg');

    fireEvent.click(screen.getByText('banner_1.jpg'));
    fireEvent.click(screen.getByText('report.pdf'));

    const insertBtn = screen.getByRole('button', {
      name: /Вставити обрані \(2\)/i,
    });
    expect(insertBtn).toBeEnabled();
    fireEvent.click(insertBtn);

    expect(onConfirm).toHaveBeenCalledWith([sampleImage, samplePdf]);
  });

  it('displays 409 usage conflict warning and allows force delete', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    (adminMediaApi.deleteMedia as jest.Mock)
      .mockRejectedValueOnce(
        new MediaInUseError('Файл використовується', [
          {
            id: 42,
            title: 'Осіння виставка',
            slug: 'osinnya-vystavka',
            oldId: null,
            status: 'published',
          },
        ]),
      )
      .mockResolvedValueOnce({
        message: 'Deleted',
        deletedId: 1,
        publicId: sampleImage.publicId,
      });

    render(<MediaLibraryPanel isAdmin={true} />);
    await screen.findByText('banner_1.jpg');

    fireEvent.click(screen.getByLabelText('Видалити banner_1.jpg'));

    expect(await screen.findByText(/Осіння виставка/i)).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Все одно видалити з Cloudinary/i }),
    );

    await waitFor(() => {
      expect(adminMediaApi.deleteMedia).toHaveBeenLastCalledWith(1, true);
    });

    confirmSpy.mockRestore();
  });

  it('triggers Cloudinary sync for admin', async () => {
    (adminMediaApi.syncCloudinary as jest.Mock).mockResolvedValue({
      message: 'OK',
      scanned: 10,
      created: 4,
      updated: 6,
    });

    render(<MediaLibraryPanel isAdmin={true} />);
    await screen.findByText('banner_1.jpg');

    fireEvent.click(
      screen.getByRole('button', { name: /Синхронізувати з Cloudinary/i }),
    );

    expect(
      await screen.findByText(/переглянуто 10, додано 4, оновлено 6/i),
    ).toBeInTheDocument();
  });

  it('renders inline sync CTA in empty state for admin and triggers sync', async () => {
    (adminMediaApi.getMedia as jest.Mock).mockResolvedValue({
      data: [],
      currentPage: 1,
      numberOfPages: 1,
      totalItems: 0,
      folders: [],
    });
    (adminMediaApi.syncCloudinary as jest.Mock).mockResolvedValue({
      message: 'OK',
      scanned: 5,
      created: 5,
      updated: 0,
    });

    render(<MediaLibraryPanel isAdmin={true} />);

    expect(
      await screen.findByText(/Файлів за обраними фільтрами не знайдено/i),
    ).toBeInTheDocument();

    const syncButtons = screen.getAllByRole('button', {
      name: /Синхронізувати з Cloudinary/i,
    });
    expect(syncButtons).toHaveLength(2);

    fireEvent.click(syncButtons[1]);

    expect(
      await screen.findByText(/переглянуто 5, додано 5, оновлено 0/i),
    ).toBeInTheDocument();
  });
});
