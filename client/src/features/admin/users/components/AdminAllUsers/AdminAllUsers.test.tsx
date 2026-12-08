import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminAllUsers from './AdminAllUsers';
import { usersApi } from '../../api/users';
import { tableUserData } from '@/types';

const refreshMock = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock, push: jest.fn() }),
}));

jest.mock('../../api/users', () => ({
  usersApi: {
    deleteUser: jest.fn(),
    createUser: jest.fn(),
  },
}));

const sampleUsers: tableUserData[] = [
  {
    id: 10,
    email: 'reader@test.com',
    name: 'Франко Іван',
    role: 'user',
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-02T00:00:00.000Z',
  },
];

describe('AdminAllUsers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('opens AddNewUser modal when clicking Додати користувача', async () => {
    render(<AdminAllUsers users={sampleUsers} isSuperAdmin={true} />);

    fireEvent.click(screen.getByRole('button', { name: /Додати користувача/i }));

    expect(await screen.findByText('Новий користувач')).toBeInTheDocument();
  });

  it('renders edit link pointing to /admin/edit-user/:id', () => {
    render(<AdminAllUsers users={sampleUsers} isSuperAdmin={true} />);

    const editLink = screen.getByTitle('Редагувати');
    expect(editLink).toHaveAttribute('href', '/admin/edit-user/10');
  });

  it('deletes user and calls router.refresh() after confirmation', async () => {
    const confirmSpy = jest.spyOn(window, 'confirm').mockReturnValue(true);
    (usersApi.deleteUser as jest.Mock).mockResolvedValue({
      message: 'User deleted successfully',
    });

    render(<AdminAllUsers users={sampleUsers} isSuperAdmin={true} />);
    fireEvent.click(screen.getByTitle('Видалити'));

    await waitFor(() => {
      expect(usersApi.deleteUser).toHaveBeenCalledWith(10);
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });

    confirmSpy.mockRestore();
  });
});
