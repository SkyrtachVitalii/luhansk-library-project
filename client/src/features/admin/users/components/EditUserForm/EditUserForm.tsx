"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UpdateUserPayload, usersApi } from "../../api/users";
import { IUser, UserGender, UserRole } from "@/types";
import styles from "./EditUserForm.module.scss";

interface EditUserFormProps {
  user: IUser;
}

export default function EditUserForm({ user }: Readonly<EditUserFormProps>) {
  const router = useRouter();
  const [firstName, setFirstName] = useState(user.firstName);
  const [lastName, setLastName] = useState(user.lastName);
  const [patronymic, setPatronymic] = useState(user.patronymic ?? "");
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [gender, setGender] = useState<UserGender>(user.gender);
  const [role, setRole] = useState<UserRole>(user.role);
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password && password.length < 6) {
      setError("Новий пароль має містити щонайменше 6 символів.");
      return;
    }

    const payload: UpdateUserPayload = {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      patronymic: patronymic.trim() || undefined,
      email: email.trim(),
      phone: phone.trim(),
      gender,
      role,
    };

    if (password.trim()) {
      payload.password = password;
    }

    setIsLoading(true);
    try {
      await usersApi.updateUser(user.id, payload);
      router.push("/admin/all-users");
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : "Не вдалося оновити дані користувача.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <h1>Редагування користувача #{user.id}</h1>
        <Link href="/admin/all-users" className={styles.backLink}>
          ← Назад до списку
        </Link>
      </div>

      {error && (
        <div role="alert" className={styles.errorMsg}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className={styles.formGrid}>
        <div className={styles.formGroup}>
          <label htmlFor="edit-firstName">Ім&apos;я *</label>
          <input
            id="edit-firstName"
            required
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="edit-lastName">Прізвище *</label>
          <input
            id="edit-lastName"
            required
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="edit-patronymic">По батькові</label>
          <input
            id="edit-patronymic"
            value={patronymic}
            onChange={(e) => setPatronymic(e.target.value)}
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="edit-email">Email *</label>
          <input
            id="edit-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="edit-phone">Телефон</label>
          <input
            id="edit-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="edit-gender">Стать</label>
          <select
            id="edit-gender"
            value={gender}
            onChange={(e) => setGender(e.target.value as UserGender)}
          >
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="edit-role">Роль у системі</label>
          <select
            id="edit-role"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
          >
            <option value="user">Читач (User)</option>
            <option value="manager">Бібліотекар (Manager)</option>
            <option value="admin">Адміністратор (Admin)</option>
          </select>
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="edit-password">
            Новий пароль (залиште порожнім, щоб не змінювати)
          </label>
          <input
            id="edit-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="******"
          />
        </div>

        <div className={styles.footer}>
          <Link href="/admin/all-users" className={styles.btnCancel}>
            Скасувати
          </Link>
          <button
            type="submit"
            className={styles.btnSubmit}
            disabled={isLoading}
          >
            {isLoading ? "Збереження..." : "Зберегти зміни"}
          </button>
        </div>
      </form>
    </div>
  );
}
