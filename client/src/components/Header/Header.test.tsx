import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import Header from './Header';
import { authApi } from '../../api/auth';

let mockPathname = '/';

jest.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

jest.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'light', setTheme: jest.fn() }),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} alt={props.alt ?? ''} />
  ),
}));

jest.mock('../../api/auth', () => ({
  authApi: {
    me: jest.fn(),
    logout: jest.fn(),
  },
}));

describe('Header', () => {
  beforeAll(() => {
    global.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockPathname = '/';
  });

  it('calls authApi.me once on mount and does not re-fetch on pathname change', async () => {
    (authApi.me as jest.Mock).mockResolvedValue({
      user: null,
      isAuthenticated: false,
    });

    const { rerender } = render(<Header />);

    await waitFor(() => {
      expect(authApi.me).toHaveBeenCalledTimes(1);
    });
    expect(screen.getAllByText('Увійти').length).toBeGreaterThan(0);

    mockPathname = '/news';
    rerender(<Header />);

    expect(authApi.me).toHaveBeenCalledTimes(1);
  });

  it('re-checks auth on auth-change event and shows Вийти for authenticated user', async () => {
    (authApi.me as jest.Mock)
      .mockResolvedValueOnce({ user: null, isAuthenticated: false })
      .mockResolvedValueOnce({
        user: {
          id: 1,
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@test.com',
          role: 'admin',
        },
        isAuthenticated: true,
      });

    render(<Header />);

    await waitFor(() => {
      expect(screen.getAllByText('Увійти').length).toBeGreaterThan(0);
    });

    await act(async () => {
      window.dispatchEvent(new Event('auth-change'));
    });

    await waitFor(() => {
      expect(authApi.me).toHaveBeenCalledTimes(2);
      expect(screen.getAllByText('Вийти').length).toBeGreaterThan(0);
    });
  });
});
