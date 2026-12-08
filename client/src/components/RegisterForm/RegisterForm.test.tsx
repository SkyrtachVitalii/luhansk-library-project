import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import RegisterForm from './RegisterForm';
import { authApi } from '@/api/auth';

jest.mock('@/api/auth', () => ({
  authApi: {
    register: jest.fn(),
  },
}));

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText(/Прізвище/i), {
    target: { value: 'Шевченко' },
  });
  fireEvent.change(screen.getByLabelText(/Ім'я/i), {
    target: { value: 'Тарас' },
  });
  fireEvent.change(screen.getByLabelText(/Email/i), {
    target: { value: 'taras@test.com' },
  });
  fireEvent.change(screen.getByLabelText(/Пароль \(мін/i), {
    target: { value: 'secret123' },
  });
  fireEvent.change(screen.getByLabelText(/Підтвердження пароля/i), {
    target: { value: 'secret123' },
  });
  fireEvent.change(screen.getByLabelText(/Телефон/i), {
    target: { value: '+380501112233' },
  });
  fireEvent.change(screen.getByLabelText(/Дата народження/i), {
    target: { value: '1995-03-09' },
  });
  fireEvent.change(screen.getByLabelText(/Місто \/ адреса/i), {
    target: { value: 'м. Київ' },
  });
}

describe('RegisterForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('requires password confirmation match and GDPR consent', async () => {
    render(<RegisterForm />);
    fillRequiredFields();

    fireEvent.change(screen.getByLabelText(/Підтвердження пароля/i), {
      target: { value: 'different' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Зареєструватися' }));

    expect(await screen.findByText('Паролі не збігаються.')).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Підтвердження пароля/i), {
      target: { value: 'secret123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Зареєструватися' }));

    expect(
      await screen.findByText(/Необхідно надати згоду на обробку/i),
    ).toBeInTheDocument();
    expect(authApi.register).not.toHaveBeenCalled();
  });

  it('submits valid registration and displays success confirmation', async () => {
    (authApi.register as jest.Mock).mockResolvedValue({
      message: 'User registered successfully',
      user: { id: 1, email: 'taras@test.com', role: 'user' },
    });

    render(<RegisterForm />);
    fillRequiredFields();
    fireEvent.click(screen.getByLabelText(/Надаю згоду/i));
    fireEvent.click(screen.getByRole('button', { name: 'Зареєструватися' }));

    await waitFor(() => {
      expect(authApi.register).toHaveBeenCalledWith({
        firstName: 'Тарас',
        lastName: 'Шевченко',
        patronymic: undefined,
        email: 'taras@test.com',
        password: 'secret123',
        phone: '+380501112233',
        dateOfBirth: '1995-03-09',
        gender: 'Male',
        address: 'м. Київ',
        gdprConsent: true,
      });
      expect(
        screen.getByText('Реєстрацію успішно завершено'),
      ).toBeInTheDocument();
    });
  });
});
