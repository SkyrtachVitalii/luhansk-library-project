import React from 'react';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import Header from './Header';
import { authApi } from '../../api/auth';
import type { IUser, UserRole } from '@/types';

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

const createMockUser = (role: UserRole): IUser => ({
  id: 1,
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@test.com',
  phone: '+380501234567',
  dateOfBirth: '1990-01-01T00:00:00.000Z',
  gender: 'Female',
  address: 'Kyiv',
  gdprConsent: true,
  role,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
});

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

  it('does not render Адмінпанель for guest users', async () => {
    (authApi.me as jest.Mock).mockResolvedValue({
      user: null,
      isAuthenticated: false,
    });

    render(<Header />);

    await waitFor(() => {
      expect(authApi.me).toHaveBeenCalledTimes(1);
    });

    expect(screen.getAllByText('Увійти').length).toBeGreaterThan(0);
    expect(screen.queryByText('Адмінпанель')).not.toBeInTheDocument();
  });

  it('does not render Адмінпанель for regular user role', async () => {
    (authApi.me as jest.Mock).mockResolvedValue({
      user: createMockUser('user'),
      isAuthenticated: true,
    });

    render(<Header />);

    await waitFor(() => {
      expect(screen.getAllByText('Вийти').length).toBeGreaterThan(0);
    });

    expect(screen.queryByText('Адмінпанель')).not.toBeInTheDocument();
  });

  it.each<UserRole>(['admin', 'manager'])(
    'renders Адмінпанель directly before Вийти for %s role',
    async (role) => {
      (authApi.me as jest.Mock).mockResolvedValue({
        user: createMockUser(role),
        isAuthenticated: true,
      });

      const { container } = render(<Header />);

      await waitFor(() => {
        expect(screen.getByText('Адмінпанель')).toBeInTheDocument();
      });

      const nav = container.querySelector('nav');
      expect(nav).not.toBeNull();
      const navLinks = within(nav as HTMLElement).getAllByRole('link');
      const linkLabels = navLinks.map((link) => link.textContent);

      const adminIndex = linkLabels.indexOf('Адмінпанель');
      const logoutIndex = linkLabels.indexOf('Вийти');

      expect(adminIndex).toBeGreaterThan(-1);
      expect(logoutIndex).toBe(adminIndex + 1);
      expect(navLinks[adminIndex]).toHaveAttribute('href', '/admin');
    },
  );

  it('highlights Адмінпанель as active on /admin and /admin/* routes only', async () => {
    (authApi.me as jest.Mock).mockResolvedValue({
      user: createMockUser('admin'),
      isAuthenticated: true,
    });

    mockPathname = '/admin';
    const { container, rerender } = render(<Header />);

    await waitFor(() => {
      expect(screen.getByText('Адмінпанель')).toBeInTheDocument();
    });

    const nav = container.querySelector('nav') as HTMLElement;
    expect(within(nav).getByText('Адмінпанель').className).toMatch(/active/);

    mockPathname = '/admin/all-users';
    rerender(<Header />);
    expect(within(nav).getByText('Адмінпанель').className).toMatch(/active/);

    mockPathname = '/news';
    rerender(<Header />);
    expect(within(nav).getByText('Адмінпанель').className).not.toMatch(/active/);
  });

  it('reveals Адмінпанель before Вийти after auth-change login for manager', async () => {
    (authApi.me as jest.Mock)
      .mockResolvedValueOnce({ user: null, isAuthenticated: false })
      .mockResolvedValueOnce({
        user: createMockUser('manager'),
        isAuthenticated: true,
      });

    const { container } = render(<Header />);

    await waitFor(() => {
      expect(screen.getAllByText('Увійти').length).toBeGreaterThan(0);
    });
    expect(screen.queryByText('Адмінпанель')).not.toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(new Event('auth-change'));
    });

    await waitFor(() => {
      expect(screen.getByText('Адмінпанель')).toBeInTheDocument();
    });

    const nav = container.querySelector('nav') as HTMLElement;
    const linkLabels = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent);
    const adminIndex = linkLabels.indexOf('Адмінпанель');
    expect(linkLabels[adminIndex + 1]).toBe('Вийти');
  });

  it('marks <header> with data-site-header="true" and syncs --header-height CSS variable', async () => {
    (authApi.me as jest.Mock).mockResolvedValue({
      user: null,
      isAuthenticated: false,
    });

    const { container } = render(<Header />);

    await waitFor(() => {
      expect(authApi.me).toHaveBeenCalledTimes(1);
    });

    const header = container.querySelector('header');
    expect(header).not.toBeNull();
    expect(header).toHaveAttribute('data-site-header', 'true');
    expect(
      document.documentElement.style.getPropertyValue('--header-height'),
    ).toMatch(/^\d+px$/);
  });
});
