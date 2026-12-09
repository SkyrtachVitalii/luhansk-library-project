"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clock,
  Eye,
  FileEdit,
  LayoutTemplate,
  Save,
  Send,
} from "lucide-react";
import SinglePost from "@/components/SinglePost/SinglePost";
import SafeHTML from "@/components/SafeHTML/SafeHTML";
import {
  DEFAULT_POST_LANG,
  getPostUrl,
  IPost,
  PostContentFormat,
  PostCoverConfig,
  PostStatus,
  TiptapDoc,
} from "@/types";
import { adminPostsApi, SavePostPayload } from "../api/posts";
import { slugifyPostTitle } from "../utils/slugify";
import {
  EMPTY_TIPTAP_DOC,
  extractPlainTextFromTiptap,
} from "../utils/tiptap-helpers";
import {
  formatAdminDateTime,
  fromDateTimeLocalInputValue,
  isIsoInFuture,
  isPostScheduled,
  toDateTimeLocalInputValue,
} from "../utils/post-schedule";
import PostEditorCanvas from "../editor/components/PostEditorCanvas";
import CardCoverStudio, { PostMetaState } from "./CardCoverStudio";
import styles from "./PostEditorWorkspace.module.scss";

interface PostEditorWorkspaceProps {
  mode: "create" | "edit";
  initialPost?: IPost;
}

type WorkspaceTab = "editor" | "card" | "preview";

function buildInitialMeta(post?: IPost): PostMetaState {
  if (!post) {
    return {
      title: "",
      slug: "",
      shortDescription: "",
      category: "news",
      lang: DEFAULT_POST_LANG,
      status: "published",
      showOnHome: true,
      publishedAtLocal: "",
      author: "",
      tags: [],
      coverConfig: {
        mode: "none",
        showInList: true,
        showInPost: true,
      },
    };
  }

  const initialCover: PostCoverConfig = post.coverConfig ?? {
    mode: post.imageUrl ? "image" : "none",
    ...(post.imageUrl ? { imageUrl: post.imageUrl } : {}),
    showInList: true,
    showInPost: true,
  };

  return {
    title: post.title,
    slug: post.slug ?? "",
    shortDescription: post.shortDescription ?? "",
    category: post.category,
    lang: post.lang,
    status: post.status ?? "published",
    showOnHome: post.showOnHome ?? true,
    publishedAtLocal: toDateTimeLocalInputValue(post.publishedAt),
    author: post.author ?? "",
    tags: (post.tags ?? []).filter((t) => t !== "archive"),
    coverConfig: initialCover,
  };
}

export default function PostEditorWorkspace({
  mode,
  initialPost,
}: PostEditorWorkspaceProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("editor");
  const [meta, setMeta] = useState<PostMetaState>(() =>
    buildInitialMeta(initialPost),
  );
  const [slugEditedManually, setSlugEditedManually] = useState(
    Boolean(initialPost?.slug),
  );

  const initialIsLegacy =
    mode === "edit" &&
    initialPost?.contentFormat !== "tiptap_json" &&
    !initialPost?.contentJson;

  const [contentFormat, setContentFormat] = useState<PostContentFormat>(
    initialIsLegacy ? "legacy_html" : "tiptap_json",
  );
  const [doc, setDoc] = useState<TiptapDoc>(
    initialPost?.contentJson &&
      Array.isArray(initialPost.contentJson.content) &&
      initialPost.contentJson.content.length > 0
      ? initialPost.contentJson
      : EMPTY_TIPTAP_DOC,
  );
  const [legacyHtmlSeed, setLegacyHtmlSeed] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedPost, setSavedPost] = useState<IPost | null>(null);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const handleTitleChange = (title: string) => {
    setIsDirty(true);
    setMeta((prev) => ({
      ...prev,
      title,
      slug: slugEditedManually ? prev.slug : slugifyPostTitle(title),
    }));
  };

  const handleMetaChange = (next: PostMetaState) => {
    setIsDirty(true);
    setMeta(next);
  };

  const handleDocChange = (nextDoc: TiptapDoc) => {
    setIsDirty(true);
    setDoc(nextDoc);
  };

  const handleConvertLegacyToTiptap = () => {
    if (!initialPost) return;
    const confirmed = window.confirm(
      "Конвертувати архівний HTML-текст у сучасний блоковий редактор? Складна таблична/Bootstrap-верстка може спроститись. Зміни збережуться в базі лише після натискання кнопки збереження.",
    );
    if (!confirmed) return;

    setLegacyHtmlSeed(initialPost.content);
    setContentFormat("tiptap_json");
    setIsDirty(true);
  };

  const resolvedPublishedAtIso = meta.publishedAtLocal.trim()
    ? fromDateTimeLocalInputValue(meta.publishedAtLocal)
    : null;
  const isScheduledSelection = isIsoInFuture(resolvedPublishedAtIso);

  const handleSave = async (targetStatus?: PostStatus) => {
    const trimmedTitle = meta.title.trim();
    if (!trimmedTitle) {
      setError("Вкажіть заголовок публікації");
      return;
    }

    if (meta.publishedAtLocal.trim() && !resolvedPublishedAtIso) {
      setError("Вкажіть коректну дату та час публікації");
      return;
    }

    const effectiveStatus = targetStatus ?? meta.status;
    setIsSaving(true);
    setError(null);

    try {
      const payload: SavePostPayload = {
        title: trimmedTitle,
        slug: meta.slug.trim() || undefined,
        shortDescription: meta.shortDescription,
        category: meta.category,
        lang: meta.lang,
        status: effectiveStatus,
        showOnHome: meta.showOnHome,
        publishedAt: resolvedPublishedAtIso,
        author: meta.author.trim() || undefined,
        tags: meta.tags,
        coverConfig: meta.coverConfig,
        contentFormat,
        ...(contentFormat === "tiptap_json"
          ? { contentJson: doc }
          : { content: initialPost?.content ?? "" }),
      };

      const result =
        mode === "create"
          ? await adminPostsApi.createPost(payload)
          : await adminPostsApi.updatePost(initialPost!.id, payload);

      setIsDirty(false);
      setSavedPost(result);
      setMeta((prev) => ({
        ...prev,
        status: result.status ?? effectiveStatus,
        slug: result.slug ?? prev.slug,
        publishedAtLocal: toDateTimeLocalInputValue(result.publishedAt),
      }));

      if (mode === "create") {
        router.replace(`/admin/edit-post/${result.id}`);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося зберегти публікацію",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const previewPost: IPost = {
    id: initialPost?.id ?? 0,
    slug: meta.slug || "preview",
    title: meta.title || "Заголовок публікації",
    shortDescription: meta.shortDescription,
    content: initialPost?.content ?? extractPlainTextFromTiptap(doc, 1000),
    contentFormat,
    contentJson: contentFormat === "tiptap_json" ? doc : null,
    imageUrl:
      meta.coverConfig.mode === "slider"
        ? (meta.coverConfig.slides?.[0]?.url ?? "")
        : (meta.coverConfig.imageUrl ?? ""),
    coverConfig: meta.coverConfig,
    category: meta.category,
    lang: meta.lang,
    status: meta.status,
    showOnHome: meta.showOnHome,
    viewsCount: initialPost?.viewsCount ?? 0,
    tags: meta.tags,
    author: meta.author || "ЛОУНБ",
    publishedAt:
      resolvedPublishedAtIso ??
      initialPost?.publishedAt ??
      new Date().toISOString(),
    createdAt: initialPost?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    oldId: initialPost?.oldId ?? null,
  };

  return (
    <div className={styles.workspace}>
      <div className={styles.topBar}>
        <div className="flex items-center gap-3">
          <Link href="/admin/all-posts" className={styles.btn}>
            <ArrowLeft size={16} /> До списку постів
          </Link>
          <h1 className="text-lg font-bold text-[var(--foreground)]">
            {mode === "create"
              ? "Нова публікація"
              : `Редагування поста #${initialPost?.id ?? ""}`}
          </h1>
        </div>

        <div className={styles.actionsGroup}>
          <button
            type="button"
            className={`${styles.schedulePill} ${
              isScheduledSelection ? styles.schedulePillActive : ""
            }`}
            onClick={() => setActiveTab("card")}
            title="Налаштувати дату та час публікації"
          >
            {isScheduledSelection ? (
              <>
                <Clock size={14} />
                <span suppressHydrationWarning>
                  Заплановано: {formatAdminDateTime(resolvedPublishedAtIso)}
                </span>
              </>
            ) : resolvedPublishedAtIso ? (
              <>
                <Calendar size={14} />
                <span suppressHydrationWarning>
                  Дата: {formatAdminDateTime(resolvedPublishedAtIso)}
                </span>
              </>
            ) : (
              <>
                <Clock size={14} />
                <span>Запланувати...</span>
              </>
            )}
          </button>

          <button
            type="button"
            className={styles.btn}
            disabled={isSaving}
            onClick={() => void handleSave("draft")}
          >
            <Save size={16} />
            {isSaving ? "Збереження..." : "Зберегти як чернетку"}
          </button>
          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={isSaving}
            onClick={() => void handleSave("published")}
          >
            {isScheduledSelection ? <Clock size={16} /> : <Send size={16} />}
            {isScheduledSelection
              ? mode === "create"
                ? "Запланувати публікацію"
                : "Зберегти розклад"
              : mode === "create"
                ? "Опублікувати"
                : "Зберегти та опублікувати"}
          </button>
        </div>
      </div>

      {error ? <div className={styles.bannerError}>{error}</div> : null}

      {savedPost ? (
        <div className={styles.bannerSuccess}>
          {isPostScheduled(savedPost) ? (
            <span suppressHydrationWarning>
              Публікацію заплановано на {formatAdminDateTime(savedPost.publishedAt)}.
            </span>
          ) : savedPost.status === "draft" ? (
            <span suppressHydrationWarning>
              Публікацію збережено як чернетку
              {savedPost.publishedAt
                ? ` (запланована дата: ${formatAdminDateTime(savedPost.publishedAt)})`
                : ""}
              .
            </span>
          ) : (
            <span>
              Публікацію успішно збережено (
              {savedPost.status === "archived" ? "Архів" : "Опубліковано"}).
            </span>
          )}
          {savedPost.status === "published" && !isPostScheduled(savedPost) ? (
            <Link
              href={getPostUrl(savedPost)}
              target="_blank"
              className="underline font-semibold"
            >
              Відкрити на сайті →
            </Link>
          ) : null}
        </div>
      ) : null}

      <input
        type="text"
        value={meta.title}
        onChange={(e) => handleTitleChange(e.target.value)}
        placeholder="Введіть заголовок публікації..."
        className={styles.titleInput}
        aria-label="Заголовок публікації"
      />

      <div className={styles.tabs}>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === "editor" ? styles.tabBtnActive : ""}`}
          onClick={() => setActiveTab("editor")}
        >
          <FileEdit size={16} /> Контент поста
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === "card" ? styles.tabBtnActive : ""}`}
          onClick={() => setActiveTab("card")}
        >
          <LayoutTemplate size={16} /> Картка та банер / слайдер
        </button>
        <button
          type="button"
          className={`${styles.tabBtn} ${activeTab === "preview" ? styles.tabBtnActive : ""}`}
          onClick={() => setActiveTab("preview")}
        >
          <Eye size={16} /> Попередній перегляд сторінки
        </button>
      </div>

      {activeTab === "editor" ? (
        contentFormat === "legacy_html" && initialPost ? (
          <div className={styles.legacyNotice}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-bold text-base">
                  Архівний пост (legacy HTML)
                </h2>
                <p className="text-sm text-[var(--muted-foreground)]">
                  Ви можете безпечно змінювати заголовок, категорію, короткий опис, теги та банер/слайдер у вкладці «Картка та банер» без ризику зламати стару верстку, або конвертувати тіло у сучасний редактор.
                </p>
              </div>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={handleConvertLegacyToTiptap}
              >
                Конвертувати тіло в сучасний редактор
              </button>
            </div>
            <div className={styles.previewShell}>
              <SafeHTML html={initialPost.content} />
            </div>
          </div>
        ) : (
          <PostEditorCanvas
            initialDoc={legacyHtmlSeed ? null : doc}
            initialHtml={legacyHtmlSeed}
            onChange={handleDocChange}
          />
        )
      ) : null}

      {activeTab === "card" ? (
        <CardCoverStudio
          value={meta}
          onChange={handleMetaChange}
          onSlugManualEdit={() => setSlugEditedManually(true)}
          onGenerateExcerpt={() => {
            const generated = extractPlainTextFromTiptap(doc, 260);
            if (generated) {
              handleMetaChange({ ...meta, shortDescription: generated });
            }
          }}
        />
      ) : null}

      {activeTab === "preview" ? (
        <div className={styles.previewShell}>
          <SinglePost post={previewPost} />
        </div>
      ) : null}
    </div>
  );
}
