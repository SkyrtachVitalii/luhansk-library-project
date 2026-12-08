import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import EditUserForm from './EditUserForm';
import { usersApi } from '../../api/users';
import { IUser } from '@/types';

const pushMock = jest.fn();
const refreshMock = jest.fn();

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, refresh: refreshMock }),
}));

jest.mock('../../api/users', () => ({
  usersApi: {
    updateUser: jest.fn(),
  },
}));

const sampleUser: IUser = {
  id: 5,
  firstName: 'Олена',
  lastName: 'Косач',
  patronymic: 'Петрівна',
  email: 'olena@test.com',
  phone: '+380501112233',
  dateOfBirth: '1990-01-01T00:00:00.000Z',
  gender: 'Female',
  address: 'м. Київ',
  gdprConsent: true,
  role: 'manager',
  createdAt: '2025-01-01T00:00:00.000Z',
  updatedAt: '2025-01-01T00:00:00.000Z',
};

describe('EditUserForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('prefills fields and submits update without password when left empty', async () => {
    (usersApi.updateUser as jest.Mock).mockResolvedValue({
      message: 'Дані користувача оновлено',
      user: sampleUser,
    });

    render(<EditUserForm user={sampleUser} />);

    fireEvent.change(screen.getByLabelText(/Ім'я/i), {
      target: { value: 'Леся' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));

    await waitFor(() => {
      expect(usersApi.updateUser).toHaveBeenCalledWith(5, {
        firstName: 'Леся',
        lastName: 'Косач',
        patronymic: 'Петрівна',
        email: 'olena@test.com',
        phone: '+380501112233',
        gender: 'Female',
        role: 'manager',
      });
      expect(pushMock).toHaveBeenCalledWith('/admin/all-users');
      expect(refreshMock).toHaveBeenCalledTimes(1);
    });
  });

  it('validates new password length when provided', async () => {
    render(<EditUserForm user={sampleUser} />);

    fireEvent.change(screen.getByLabelText(/Новий пароль/i), {
      target: { value: '123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));

    expect(
      await screen.findByText(/Новий пароль має містити щонайменше 6 символів/i),
    ).toBeInTheDocument();
    expect(usersApi.updateUser).not.toHaveBeenCalled();
  });

  it('shows server error message if update fails', async () => {
    (usersApi.updateUser as jest.Mock).mockRejectedValue(
      new Error('Користувач із таким email вже існує'),
    );

    render(<EditUserForm user={sampleUser} />);
    fireEvent.click(screen.getByRole('button', { name: 'Зберегти зміни' }));

    expect(
      await screen.findByText('Користувач із таким email вже існує'),
    ).toBeInTheDocument();
  });
});
