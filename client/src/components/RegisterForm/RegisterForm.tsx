"use client";

import { useState } from "react";
import { authApi } from "@/api/auth";
import { UserGender } from "@/types";
import styles from "./RegisterForm.module.scss";

interface RegisterFormState {
  lastName: string;
  firstName: string;
  patronymic: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  dateOfBirth: string;
  gender: UserGender;
  address: string;
  gdprConsent: boolean;
}

const INITIAL_STATE: RegisterFormState = {
  lastName: "",
  firstName: "",
  patronymic: "",
  email: "",
  password: "",
  confirmPassword: "",
  phone: "",
  dateOfBirth: "",
  gender: "Male",
  address: "",
  gdprConsent: false,
};

export default function RegisterForm() {
  const [form, setForm] = useState<RegisterFormState>(INITIAL_STATE);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ) => {
    const target = e.target;
    const { name } = target;
    if (target instanceof HTMLInputElement && target.type === "checkbox") {
      setForm((prev) => ({ ...prev, [name]: target.checked }));
      return;
    }
    setForm((prev) => ({ ...prev, [name]: target.value }));
  };

  const openLoginModal = () => {
    window.location.hash = "login";
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (form.password.length < 6) {
      setError("Пароль має містити щонайменше 6 символів.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Паролі не збігаються.");
      return;
    }

    if (!form.gdprConsent) {
      setError("Необхідно надати згоду на обробку персональних даних.");
      return;
    }

    setIsLoading(true);
    try {
      await authApi.register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        patronymic: form.patronymic.trim() || undefined,
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        dateOfBirth: form.dateOfBirth,
        gender: form.gender,
        address: form.address.trim(),
        gdprConsent: form.gdprConsent,
      });

      setIsSuccess(true);
      setForm(INITIAL_STATE);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Не вдалося завершити реєстрацію. Спробуйте ще раз.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  if (isSuccess) {
    return (
      <div className={styles.card}>
        <div className={styles.successBox}>
          <h2>Реєстрацію успішно завершено</h2>
          <p>
            Ваш обліковий запис читача створено. Тепер ви можете увійти до
            системи за допомогою свого email та пароля.
          </p>
          <button
            type="button"
            className={styles.submitBtn}
            onClick={openLoginModal}
          >
            Увійти в акаунт
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <h1 className={styles.heading}>Реєстрація читача</h1>
      <p className={styles.subtitle}>
        Заповніть анкету, щоб отримати обліковий запис читача бібліотеки.
      </p>

      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.formGrid}>
        <div className={styles.formGroup}>
          <label htmlFor="reg-lastName">Прізвище *</label>
          <input
            id="reg-lastName"
            name="lastName"
            required
            value={form.lastName}
            onChange={handleChange}
            placeholder="Шевченко"
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-firstName">Ім&apos;я *</label>
          <input
            id="reg-firstName"
            name="firstName"
            required
            value={form.firstName}
            onChange={handleChange}
            placeholder="Тарас"
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-patronymic">По батькові</label>
          <input
            id="reg-patronymic"
            name="patronymic"
            value={form.patronymic}
            onChange={handleChange}
            placeholder="Григорович"
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-email">Email *</label>
          <input
            id="reg-email"
            type="email"
            name="email"
            required
            value={form.email}
            onChange={handleChange}
            placeholder="reader@example.com"
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-password">Пароль (мін. 6 символів) *</label>
          <input
            id="reg-password"
            type="password"
            name="password"
            required
            minLength={6}
            value={form.password}
            onChange={handleChange}
            placeholder="******"
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-confirmPassword">Підтвердження пароля *</label>
          <input
            id="reg-confirmPassword"
            type="password"
            name="confirmPassword"
            required
            minLength={6}
            value={form.confirmPassword}
            onChange={handleChange}
            placeholder="******"
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-phone">Телефон *</label>
          <input
            id="reg-phone"
            type="tel"
            name="phone"
            required
            value={form.phone}
            onChange={handleChange}
            placeholder="+380..."
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-dateOfBirth">Дата народження *</label>
          <input
            id="reg-dateOfBirth"
            type="date"
            name="dateOfBirth"
            required
            value={form.dateOfBirth}
            onChange={handleChange}
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-gender">Стать *</label>
          <select
            id="reg-gender"
            name="gender"
            value={form.gender}
            onChange={handleChange}
          >
            <option value="Male">Чоловіча</option>
            <option value="Female">Жіноча</option>
          </select>
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="reg-address">Місто / адреса *</label>
          <input
            id="reg-address"
            name="address"
            required
            value={form.address}
            onChange={handleChange}
            placeholder="м. Київ"
          />
        </div>

        <div className={styles.checkboxRow}>
          <input
            id="reg-gdprConsent"
            type="checkbox"
            name="gdprConsent"
            checked={form.gdprConsent}
            onChange={handleChange}
          />
          <label htmlFor="reg-gdprConsent">
            Надаю згоду на обробку персональних даних відповідно до чинного
            законодавства України *
          </label>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.loginLink}
            onClick={openLoginModal}
          >
            Вже є акаунт? Увійти
          </button>
          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isLoading}
          >
            {isLoading ? "Реєстрація..." : "Зареєструватися"}
          </button>
        </div>
      </form>
    </div>
  );
}
