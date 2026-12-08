"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./AdminAllUsers.module.scss";
import { usersApi } from "../../api/users";
import { tableUserData } from "@/types";
import AdminChunkFallback from "../../../shared/AdminChunkFallback";

const AddNewUser = dynamic(() => import("../AddNewUser/AddNewUser"), {
  ssr: false,
  loading: () => (
    <AdminChunkFallback label="Завантаження форми створення користувача..." />
  ),
});

interface AdminAllUsersProps {
  users: tableUserData[];
  isSuperAdmin: boolean; // Тільки адмін бачить кнопку "Додати" і "Видалити"
}

export default function AdminAllUsers({
  users,
  isSuperAdmin,
}: AdminAllUsersProps) {
  const router = useRouter();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Ви впевнені, що хочете видалити користувача "${name}"?`)) {
      return;
    }

    try {
      await usersApi.deleteUser(id);
      router.refresh();
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Помилка під час видалення";
      alert(message);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <h1>Користувачі</h1>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className={styles.btnAdd}
          >
            <span>+</span> Додати користувача
          </button>
        )}
      </div>

      <div className={styles.tableContainer}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>#</th>
              <th>Логін (Email)</th>
              <th>ПІ</th>
              <th>Роль</th>
              <th>Створено</th>
              <th>Змінено</th>
              <th>Редагувати</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user, index) => (
              <tr key={user.id}>
                <td>{index + 1}</td>
                <td>
                  <strong>{user.email}</strong>
                </td>
                <td>{user.name}</td>
                <td>{user.role}</td>
                <td>{new Date(user.createdAt).toLocaleDateString("uk-UA")}</td>
                <td>{new Date(user.updatedAt).toLocaleDateString("uk-UA")}</td>
                <td className={styles.actions}>
                  <Link
                    href={`/admin/edit-user/${user.id}`}
                    className={`${styles.iconBtn} ${styles.edit}`}
                    title="Редагувати"
                  >
                    ✎
                  </Link>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => handleDelete(user.id, user.name)}
                      className={`${styles.iconBtn} ${styles.delete}`}
                      title="Видалити"
                    >
                      ✖
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ fontSize: "0.9rem", color: "#666", padding: "10px" }}>
        Показано {users.length} записів.
      </div>

      {isAddModalOpen && (
        <AddNewUser
          onClose={() => setIsAddModalOpen(false)}
          onSuccess={() => router.refresh()}
        />
      )}
    </div>
  );
}
