"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Edit, ExternalLink, Plus, Send, Trash2 } from "lucide-react";
import Pagination from "@/components/Pagination/Pagination";
import {
  ADMIN_POST_STATUS_FILTER,
  ADMIN_POST_STATUS_FILTERS,
  ADMIN_POST_STATUS_LABELS,
  getPostUrl,
  IPost,
  POST_CATEGORIES,
  POST_CATEGORY_LABELS,
  PostStatus,
} from "@/types";
import { adminPostsApi } from "../api/posts";
import { formatAdminDateTime, isPostScheduled } from "../utils/post-schedule";
import styles from "./AdminAllPosts.module.scss";

interface AdminAllPostsProps {
  initialPosts: IPost[];
  currentPage: number;
  totalPages: number;
  totalPosts: number;
  initialFilters: {
    search: string;
    category: string;
    status: string;
    lang: string;
  };
}

export default function AdminAllPosts({
  initialPosts,
  currentPage,
  totalPages,
  totalPosts,
  initialFilters,
}: AdminAllPostsProps) {
  const router = useRouter();
  const [overrides, setOverrides] = useState<Record<number, IPost | null>>({});
  const [search, setSearch] = useState(initialFilters.search);
  const [category, setCategory] = useState(initialFilters.category);
  const [status, setStatus] = useState(initialFilters.status);
  const [lang, setLang] = useState(initialFilters.lang);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const posts = initialPosts
    .map((post) => (post.id in overrides ? overrides[post.id] : post))
    .filter((post): post is IPost => post !== null);

  const buildFilterUrl = (targetPage?: number) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (category) params.set("category", category);
    if (status && status !== ADMIN_POST_STATUS_FILTER.all) params.set("status", status);
    if (lang) params.set("lang", lang);
    if (targetPage && targetPage > 1) params.set("page", String(targetPage));
    const qs = params.toString();
    return qs ? `/admin/all-posts?${qs}` : "/admin/all-posts";
  };

  const applyFilters = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(buildFilterUrl(1));
  };

  const handleToggleStatus = async (post: IPost) => {
    const nextStatus: PostStatus =
      post.status === "published" ? "draft" : "published";
    setBusyId(post.id);
    setError(null);
    try {
      const updated = await adminPostsApi.updatePost(post.id, {
        status: nextStatus,
      });
      setOverrides((prev) => ({ ...prev, [post.id]: updated }));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося змінити статус поста",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePublishNow = async (post: IPost) => {
    setBusyId(post.id);
    setError(null);
    try {
      const updated = await adminPostsApi.updatePost(post.id, {
        status: "published",
        publishedAt: new Date().toISOString(),
      });
      setOverrides((prev) => ({ ...prev, [post.id]: updated }));
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося опублікувати пост",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (post: IPost) => {
    const confirmed = window.confirm(
      `Видалити публікацію «${post.title}»? Цю дію неможливо скасувати.`,
    );
    if (!confirmed) return;

    setBusyId(post.id);
    setError(null);
    try {
      await adminPostsApi.deletePost(post.id);
      setOverrides((prev) => ({ ...prev, [post.id]: null }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не вдалося видалити пост");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className={styles.wrapper}>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Керування постами ({totalPosts})</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Створення, редагування, керування статусом та видалення публікацій.
          </p>
        </div>

        <Link href="/admin/add-post" className={styles.createBtn}>
          <Plus size={16} /> Додати пост
        </Link>
      </div>

      <form onSubmit={applyFilters} className={styles.filtersBar}>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Пошук за заголовком або описом..."
          className={styles.input}
          aria-label="Пошук постів"
        />

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={styles.select}
          aria-label="Фільтр категорії"
        >
          <option value="">Усі категорії</option>
          {POST_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {POST_CATEGORY_LABELS[cat]}
            </option>
          ))}
        </select>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={styles.select}
          aria-label="Фільтр статусу"
        >
          {ADMIN_POST_STATUS_FILTERS.map((opt) => (
            <option key={opt} value={opt}>
              {ADMIN_POST_STATUS_LABELS[opt]}
            </option>
          ))}
        </select>

        <select
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          className={styles.select}
          aria-label="Фільтр мови"
        >
          <option value="">Усі мови</option>
          <option value="uk">Українська</option>
          <option value="en">English</option>
        </select>

        <button type="submit" className={styles.filterBtn}>
          Застосувати
        </button>
      </form>

      {error ? (
        <div className="p-3 rounded-lg bg-[var(--btn-danger-bg)] text-[var(--btn-danger-text)] text-sm">
          {error}
        </div>
      ) : null}

      <div className={styles.tableBox}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Заголовок</th>
              <th>Категорія</th>
              <th>Формат / Медіа</th>
              <th>Статус</th>
              <th>Дата</th>
              <th>Дії</th>
            </tr>
          </thead>
          <tbody>
            {posts.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-8 text-[var(--muted-foreground)]">
                  За обраними параметрами постів не знайдено.
                </td>
              </tr>
            ) : (
              posts.map((post) => {
                const isModern = post.contentFormat === "tiptap_json";
                const isSlider = post.coverConfig?.mode === "slider";
                const scheduled = isPostScheduled(post);
                const isPublished = (post.status ?? "published") === "published";
                const isLivePublished = isPublished && !scheduled;

                return (
                  <tr key={post.id}>
                    <td>
                      <div className="font-semibold text-[var(--foreground)] max-w-md">
                        {post.title}
                      </div>
                      <div className="text-xs text-[var(--muted-foreground)]">
                        #{post.id} · {post.author} · {post.lang.toUpperCase()}
                      </div>
                    </td>
                    <td>
                      {POST_CATEGORY_LABELS[post.category] ?? post.category}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        <span className={styles.badge}>
                          {isModern ? "Блоковий" : "Архів HTML"}
                        </span>
                        {isSlider ? (
                          <span className={styles.badge}>Слайдер</span>
                        ) : null}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => void handleToggleStatus(post)}
                        className={`${styles.badge} ${
                          scheduled
                            ? styles.badgeScheduled
                            : isLivePublished
                              ? styles.badgePublished
                              : styles.badgeDraft
                        } cursor-pointer`}
                        title={
                          scheduled
                            ? "Натисніть, щоб перевести в чернетку"
                            : "Натисніть для швидкого перемикання статусу"
                        }
                      >
                        {scheduled
                          ? "Заплановано"
                          : isLivePublished
                            ? "Опубліковано"
                            : post.status === "archived"
                              ? "Архів"
                              : "Чернетка"}
                      </button>
                    </td>
                    <td className="whitespace-nowrap">
                      <span suppressHydrationWarning>
                        {formatAdminDateTime(post.publishedAt || post.createdAt)}
                      </span>
                      {scheduled ? (
                        <div className="text-xs text-[var(--muted-foreground)]">
                          Вихід за розкладом
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <div className={styles.actionsCell}>
                        <Link
                          href={`/admin/edit-post/${post.id}`}
                          className={styles.actionBtn}
                        >
                          <Edit size={14} /> Редагувати
                        </Link>
                        {scheduled ? (
                          <button
                            type="button"
                            disabled={busyId === post.id}
                            onClick={() => void handlePublishNow(post)}
                            className={styles.actionBtn}
                            title="Опублікувати негайно"
                          >
                            <Send size={14} /> Опублікувати зараз
                          </button>
                        ) : null}
                        {isLivePublished ? (
                          <Link
                            href={getPostUrl(post)}
                            target="_blank"
                            className={styles.actionBtn}
                            title="Переглянути на сайті"
                          >
                            <ExternalLink size={14} />
                          </Link>
                        ) : null}
                        <button
                          type="button"
                          disabled={busyId === post.id}
                          onClick={() => void handleDelete(post)}
                          className={`${styles.actionBtn} ${styles.deleteBtn}`}
                          aria-label={`Видалити ${post.title}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={(page) => router.push(buildFilterUrl(page))}
        />
      ) : null}
    </div>
  );
}
