"use client";

import React, { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Images,
  Plus,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import PostSlider from "@/components/PostSlider/PostSlider";
import MediaLibraryModal from "@/features/admin/media/components/MediaLibraryModal";
import {
  CoverMode,
  FEED_CATEGORIES,
  POST_CATEGORY_LABELS,
  POST_LANGS,
  PostCategory,
  PostCoverConfig,
  PostLang,
  PostSlide,
  PostStatus,
  SLIDER_EFFECT_OPTIONS,
  SliderEffect,
  STATIC_PAGE_CATEGORIES,
} from "@/types";
import { adminPostsApi } from "../api/posts";
import {
  fromDateTimeLocalInputValue,
  getDefaultScheduledLocalValue,
  getLocalTimeZoneLabel,
  isIsoInFuture,
} from "../utils/post-schedule";
import styles from "./CardCoverStudio.module.scss";

export interface PostMetaState {
  title: string;
  slug: string;
  shortDescription: string;
  category: PostCategory;
  lang: PostLang;
  status: PostStatus;
  showOnHome: boolean;
  publishedAtLocal: string;
  author: string;
  tags: string[];
  coverConfig: PostCoverConfig;
}

interface CardCoverStudioProps {
  value: PostMetaState;
  onChange: (next: PostMetaState) => void;
  onSlugManualEdit: () => void;
  onGenerateExcerpt: () => void;
}

export default function CardCoverStudio({
  value,
  onChange,
  onSlugManualEdit,
  onGenerateExcerpt,
}: CardCoverStudioProps) {
  const singleFileRef = useRef<HTMLInputElement>(null);
  const sliderFilesRef = useRef<HTMLInputElement>(null);
  const [tagInput, setTagInput] = useState("");
  const [slideUrlInput, setSlideUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [mediaModalMode, setMediaModalMode] = useState<
    null | "single" | "multiple"
  >(null);

  const patchMeta = (patch: Partial<PostMetaState>) => {
    onChange({ ...value, ...patch });
  };

  const patchCover = (patch: Partial<PostCoverConfig>) => {
    onChange({
      ...value,
      coverConfig: {
        ...value.coverConfig,
        ...patch,
      },
    });
  };

  const addTag = (raw: string) => {
    const clean = raw.trim().replace(/^#/, "");
    if (!clean) return;
    if (
      value.tags.some((t) => t.toLowerCase() === clean.toLowerCase()) ||
      value.tags.length >= 20
    ) {
      return;
    }
    patchMeta({ tags: [...value.tags, clean] });
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
      setTagInput("");
    }
  };

  const handleSingleImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);
    try {
      const res = await adminPostsApi.uploadMedia(file);
      patchCover({
        mode: "image",
        imageUrl: res.url,
        imageAlt: value.coverConfig.imageAlt || value.title,
      });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Помилка завантаження банера",
      );
    } finally {
      setIsUploading(false);
      if (singleFileRef.current) singleFileRef.current.value = "";
    }
  };

  const handleSliderFilesUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setIsUploading(true);
    setUploadError(null);
    try {
      const uploaded: PostSlide[] = [];
      for (const file of files) {
        const res = await adminPostsApi.uploadMedia(file);
        uploaded.push({ url: res.url, alt: file.name, caption: "" });
      }
      const existing = value.coverConfig.slides ?? [];
      patchCover({ mode: "slider", slides: [...existing, ...uploaded] });
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Помилка завантаження слайдів",
      );
    } finally {
      setIsUploading(false);
      if (sliderFilesRef.current) sliderFilesRef.current.value = "";
    }
  };

  const handleAddSlideUrl = () => {
    const trimmed = slideUrlInput.trim();
    if (!trimmed) return;
    const existing = value.coverConfig.slides ?? [];
    patchCover({
      mode: "slider",
      slides: [...existing, { url: trimmed, alt: "", caption: "" }],
    });
    setSlideUrlInput("");
  };

  const slides = value.coverConfig.slides ?? [];

  const updateSlide = (idx: number, patch: Partial<PostSlide>) => {
    patchCover({
      slides: slides.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    });
  };

  const moveSlide = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    patchCover({ slides: next });
  };

  const removeSlide = (idx: number) => {
    patchCover({ slides: slides.filter((_, i) => i !== idx) });
  };

  const showInList = value.coverConfig.showInList !== false;
  const resolvedPublishedIso = fromDateTimeLocalInputValue(
    value.publishedAtLocal,
  );
  const isCustomDateMode = value.publishedAtLocal.trim() !== "";
  const isScheduledDate = isIsoInFuture(resolvedPublishedIso);
  const previewDateIso = resolvedPublishedIso ?? new Date().toISOString();

  return (
    <div className={styles.studioGrid}>
      <div className="flex flex-col gap-5">
        {/* Секція 1: Публікація, категорія, короткий опис та теги */}
        <section className={styles.panel}>
          <h2 className={styles.sectionTitle}>
            Параметри публікації та картки в стрічці
          </h2>

          <div className={styles.twoCols}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="post-category">
                Категорія / розділ
              </label>
              <select
                id="post-category"
                className={styles.select}
                value={value.category}
                onChange={(e) => {
                  const nextCat = e.target.value as PostCategory;
                  const isStatic = STATIC_PAGE_CATEGORIES.includes(nextCat);
                  patchMeta({
                    category: nextCat,
                    showOnHome: isStatic ? false : value.showOnHome,
                  });
                }}
              >
                <optgroup label="Стрічки та рубрики">
                  {FEED_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {POST_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Статичні сторінки сайту">
                  {STATIC_PAGE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {POST_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="post-status">
                Статус публікації
              </label>
              <select
                id="post-status"
                className={styles.select}
                value={value.status}
                onChange={(e) =>
                  patchMeta({ status: e.target.value as PostStatus })
                }
              >
                <option value="published">Опубліковано</option>
                <option value="draft">Чернетка (приховано)</option>
                <option value="archived">Архів</option>
              </select>
            </div>
          </div>

          <div className={styles.twoCols}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="post-lang">
                Мова
              </label>
              <select
                id="post-lang"
                className={styles.select}
                value={value.lang}
                onChange={(e) =>
                  patchMeta({ lang: e.target.value as PostLang })
                }
              >
                {POST_LANGS.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang === "uk" ? "Українська (uk)" : "English (en)"}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="post-author">
                Автор / підрозділ
              </label>
              <input
                id="post-author"
                type="text"
                className={styles.input}
                value={value.author}
                onChange={(e) => patchMeta({ author: e.target.value })}
                placeholder="Напр.: Пресслужба ЛОУНБ"
              />
            </div>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="post-slug">
              URL-адреса (Slug)
            </label>
            <input
              id="post-slug"
              type="text"
              className={styles.input}
              value={value.slug}
              onChange={(e) => {
                onSlugManualEdit();
                patchMeta({ slug: e.target.value });
              }}
              placeholder="knyzhkova-vystavka-2026"
            />
          </div>

          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label className={styles.label} htmlFor="post-published-at">
                Дата та час публікації
              </label>
              <span
                className="text-xs text-[var(--muted-foreground)]"
                suppressHydrationWarning
              >
                Часовий пояс: {getLocalTimeZoneLabel()}
              </span>
            </div>

            <div className={styles.scheduleModeTabs}>
              <button
                type="button"
                className={`${styles.modeTab} ${
                  !isCustomDateMode ? styles.modeTabActive : ""
                }`}
                onClick={() => patchMeta({ publishedAtLocal: "" })}
              >
                Одразу (поточний час)
              </button>
              <button
                type="button"
                className={`${styles.modeTab} ${
                  isCustomDateMode ? styles.modeTabActive : ""
                }`}
                onClick={() =>
                  patchMeta({
                    publishedAtLocal: isCustomDateMode
                      ? value.publishedAtLocal
                      : getDefaultScheduledLocalValue(),
                  })
                }
              >
                За розкладом або своя дата
              </button>
            </div>

            {isCustomDateMode ? (
              <div className="flex flex-col gap-1.5">
                <input
                  id="post-published-at"
                  type="datetime-local"
                  className={styles.input}
                  value={value.publishedAtLocal}
                  onChange={(e) =>
                    patchMeta({ publishedAtLocal: e.target.value })
                  }
                />
                <p className="text-xs text-[var(--muted-foreground)]">
                  {isScheduledDate
                    ? "Запланована публікація: пост з'явиться на сайті автоматично у вказаний час (затримка ISR-кешу до 5 хв)."
                    : "Пост буде доступний одразу після публікації з вказаною датою в хронології."}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted-foreground)]">
                Дата публікації зафіксується автоматично в момент натискання «Опублікувати».
              </p>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={value.showOnHome}
              onChange={(e) => patchMeta({ showOnHome: e.target.checked })}
            />
            Показувати цей пост у стрічці на Головній сторінці
          </label>

          <div className={styles.field}>
            <div className={styles.labelRow}>
              <label className={styles.label} htmlFor="post-excerpt">
                Короткий опис для картки (Головна, Новини, Пропонуємо, Теги)
              </label>
              <button
                type="button"
                className={styles.inlineBtn}
                onClick={onGenerateExcerpt}
              >
                <Wand2 size={14} /> Згенерувати з тексту
              </button>
            </div>
            <textarea
              id="post-excerpt"
              rows={3}
              className={styles.textarea}
              value={value.shortDescription}
              onChange={(e) => patchMeta({ shortDescription: e.target.value })}
              placeholder="Короткий анонс, який бачать читачі у списку постів..."
            />
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="post-tags">
              Теги (натисніть Enter або кому)
            </label>
            <div className="flex gap-2">
              <input
                id="post-tags"
                type="text"
                className={styles.input}
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Додати тег..."
              />
              <button
                type="button"
                className={styles.inlineBtn}
                onClick={() => {
                  addTag(tagInput);
                  setTagInput("");
                }}
              >
                <Plus size={14} /> Додати
              </button>
            </div>
            {value.tags.length > 0 ? (
              <div className={styles.tagsBox}>
                {value.tags.map((tag) => (
                  <span key={tag} className={styles.tagChip}>
                    #{tag}
                    <button
                      type="button"
                      onClick={() =>
                        patchMeta({
                          tags: value.tags.filter((t) => t !== tag),
                        })
                      }
                      aria-label={`Видалити тег ${tag}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        {/* Секція 2: Банер або Слайдер обкладинки */}
        <section className={styles.panel}>
          <h2 className={styles.sectionTitle}>
            Обкладинка поста (Банер або Слайдер Swiper)
          </h2>

          <div className={styles.modeTabs}>
            {(
              [
                { mode: "image", label: "Одне зображення" },
                { mode: "slider", label: "Слайдер (Swiper)" },
                { mode: "none", label: "Без банера" },
              ] as ReadonlyArray<{ mode: CoverMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.mode}
                type="button"
                className={`${styles.modeTab} ${
                  value.coverConfig.mode === opt.mode
                    ? styles.modeTabActive
                    : ""
                }`}
                onClick={() => patchCover({ mode: opt.mode })}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={value.coverConfig.showInList !== false}
                onChange={(e) => patchCover({ showInList: e.target.checked })}
              />
              Показувати у картці стрічки
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={value.coverConfig.showInPost !== false}
                onChange={(e) => patchCover({ showInPost: e.target.checked })}
              />
              Показувати у шапці сторінки поста
            </label>
          </div>

          {uploadError ? (
            <p className="text-sm text-red-600">{uploadError}</p>
          ) : null}

          {value.coverConfig.mode === "image" ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                <input
                  ref={singleFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  hidden
                  onChange={handleSingleImageUpload}
                />
                <button
                  type="button"
                  className={`${styles.inlineBtn} ${styles.primaryBtn}`}
                  disabled={isUploading}
                  onClick={() => singleFileRef.current?.click()}
                >
                  <Upload size={14} />
                  {isUploading ? "Завантаження..." : "Завантажити у Cloudinary"}
                </button>
                <button
                  type="button"
                  className={styles.inlineBtn}
                  onClick={() => setMediaModalMode("single")}
                >
                  <Images size={14} /> Обрати з медіатеки
                </button>
                <input
                  type="url"
                  className={`${styles.input} flex-1`}
                  value={value.coverConfig.imageUrl ?? ""}
                  onChange={(e) => patchCover({ imageUrl: e.target.value })}
                  placeholder="Або URL зображення банера..."
                />
              </div>
              <input
                type="text"
                className={styles.input}
                value={value.coverConfig.imageAlt ?? ""}
                onChange={(e) => patchCover({ imageAlt: e.target.value })}
                placeholder="Alt-опис обкладинки"
              />
            </div>
          ) : null}

          {value.coverConfig.mode === "slider" ? (
            <div className="flex flex-col gap-3">
              <div className={styles.twoCols}>
                <div className={styles.field}>
                  <label className={styles.label} htmlFor="cover-effect">
                    Ефект переходу
                  </label>
                  <select
                    id="cover-effect"
                    className={styles.select}
                    value={value.coverConfig.effect ?? "slide"}
                    onChange={(e) =>
                      patchCover({ effect: e.target.value as SliderEffect })
                    }
                  >
                    {SLIDER_EFFECT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end gap-3 pb-1">
                  <div className={styles.field}>
            <div className={styles.labelRow}>
              <label className={styles.label} htmlFor="post-published-at">
                Дата та час публікації
              </label>
              <span
                className="text-xs text-[var(--muted-foreground)]"
                suppressHydrationWarning
              >
                Часовий пояс: {getLocalTimeZoneLabel()}
              </span>
            </div>

            <div className={styles.scheduleModeTabs}>
              <button
                type="button"
                className={`${styles.modeTab} ${
                  !isCustomDateMode ? styles.modeTabActive : ""
                }`}
                onClick={() => patchMeta({ publishedAtLocal: "" })}
              >
                Одразу (поточний час)
              </button>
              <button
                type="button"
                className={`${styles.modeTab} ${
                  isCustomDateMode ? styles.modeTabActive : ""
                }`}
                onClick={() =>
                  patchMeta({
                    publishedAtLocal: isCustomDateMode
                      ? value.publishedAtLocal
                      : getDefaultScheduledLocalValue(),
                  })
                }
              >
                За розкладом або своя дата
              </button>
            </div>

            {isCustomDateMode ? (
              <div className="flex flex-col gap-1.5">
                <input
                  id="post-published-at"
                  type="datetime-local"
                  className={styles.input}
                  value={value.publishedAtLocal}
                  onChange={(e) =>
                    patchMeta({ publishedAtLocal: e.target.value })
                  }
                />
                <p className="text-xs text-[var(--muted-foreground)]">
                  {isScheduledDate
                    ? "Запланована публікація: пост з'явиться на сайті автоматично у вказаний час (затримка ISR-кешу до 5 хв)."
                    : "Пост буде доступний одразу після публікації з вказаною датою в хронології."}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[var(--muted-foreground)]">
                Дата публікації зафіксується автоматично в момент натискання «Опублікувати».
              </p>
            )}
          </div>

          <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(value.coverConfig.autoplay)}
                      onChange={(e) =>
                        patchCover({ autoplay: e.target.checked })
                      }
                    />
                    Автопрокрутка
                  </label>
                  {value.coverConfig.autoplay ? (
                    <input
                      type="number"
                      min={1500}
                      max={15000}
                      step={500}
                      value={value.coverConfig.autoplayDelayMs ?? 4500}
                      onChange={(e) =>
                        patchCover({
                          autoplayDelayMs: Number(e.target.value) || 4500,
                        })
                      }
                      className={styles.input}
                      style={{ width: 95 }}
                    />
                  ) : null}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <input
                  ref={sliderFilesRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  hidden
                  onChange={handleSliderFilesUpload}
                />
                <button
                  type="button"
                  className={`${styles.inlineBtn} ${styles.primaryBtn}`}
                  disabled={isUploading}
                  onClick={() => sliderFilesRef.current?.click()}
                >
                  <Upload size={14} />
                  {isUploading ? "Завантаження..." : "Завантажити слайди"}
                </button>
                <button
                  type="button"
                  className={styles.inlineBtn}
                  onClick={() => setMediaModalMode("multiple")}
                >
                  <Images size={14} /> Обрати з медіатеки
                </button>
                <input
                  type="url"
                  className={`${styles.input} flex-1`}
                  value={slideUrlInput}
                  onChange={(e) => setSlideUrlInput(e.target.value)}
                  placeholder="Або URL слайда..."
                />
                <button
                  type="button"
                  className={styles.inlineBtn}
                  onClick={handleAddSlideUrl}
                >
                  <Plus size={14} /> Додати
                </button>
              </div>

              {slides.map((slide, idx) => (
                <div key={`${slide.url}-${idx}`} className={styles.slideCard}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.url}
                    alt={slide.alt || `Слайд ${idx + 1}`}
                    className={styles.slideThumb}
                  />
                  <div className="flex flex-col gap-1">
                    <input
                      type="text"
                      className={styles.input}
                      value={slide.caption ?? ""}
                      onChange={(e) =>
                        updateSlide(idx, { caption: e.target.value })
                      }
                      placeholder="Підпис слайда"
                    />
                    <input
                      type="text"
                      className={styles.input}
                      value={slide.alt ?? ""}
                      onChange={(e) => updateSlide(idx, { alt: e.target.value })}
                      placeholder="Alt-текст"
                    />
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className={styles.inlineBtn}
                      disabled={idx === 0}
                      onClick={() => moveSlide(idx, -1)}
                      aria-label="Вгору"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      className={styles.inlineBtn}
                      disabled={idx === slides.length - 1}
                      onClick={() => moveSlide(idx, 1)}
                      aria-label="Вниз"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className={`${styles.inlineBtn} ${styles.dangerBtn}`}
                      onClick={() => removeSlide(idx)}
                      aria-label="Видалити слайд"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      </div>

      {/* Секція 3: Живе прев'ю картки у стрічці */}
      <aside className={`${styles.panel} ${styles.previewSticky}`}>
        <h2 className={styles.sectionTitle}>
          Попередній перегляд картки у стрічці
        </h2>
        <div className={styles.previewCard}>
          <h3 className={styles.previewTitle}>
            {value.title.trim() || "Заголовок публікації"}
          </h3>
          <span className={styles.previewDate} suppressHydrationWarning>
            {new Date(previewDateIso).toLocaleDateString("uk-UA")}
          </span>

          {showInList &&
          value.coverConfig.mode === "slider" &&
          slides.length > 0 ? (
            <PostSlider
              slides={slides}
              effect={value.coverConfig.effect ?? "slide"}
              autoplay={Boolean(value.coverConfig.autoplay)}
              autoplayDelayMs={value.coverConfig.autoplayDelayMs ?? 4500}
              variant="card"
            />
          ) : null}

          {showInList &&
          value.coverConfig.mode === "image" &&
          value.coverConfig.imageUrl ? (
            <div className={styles.previewImgBox}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={value.coverConfig.imageUrl}
                alt={value.coverConfig.imageAlt || value.title}
              />
            </div>
          ) : null}

          {value.shortDescription.trim() ? (
            <p className={styles.previewExcerpt}>{value.shortDescription}</p>
          ) : (
            <p className="text-sm italic text-[var(--muted-foreground)] mb-3">
              Короткий опис картки ще не заповнено...
            </p>
          )}

          {value.tags.length > 0 ? (
            <div className={styles.tagsBox}>
              {value.tags.map((t) => (
                <span key={t} className={styles.tagChip}>
                  #{t}
                </span>
              ))}
            </div>
          ) : null}

          <div className="text-right mt-3 font-semibold text-sm text-[var(--accent-color1)]">
            Читати далі →
          </div>
        </div>
      </aside>

      <MediaLibraryModal
        isOpen={mediaModalMode !== null}
        onClose={() => setMediaModalMode(null)}
        selectionMode={mediaModalMode === "multiple" ? "multiple" : "single"}
        defaultType="image"
        onSelect={(assets) => {
          if (mediaModalMode === "single") {
            const picked = assets[0];
            if (!picked) return;
            patchCover({
              mode: "image",
              imageUrl: picked.url,
              imageAlt:
                value.coverConfig.imageAlt ||
                picked.alt ||
                picked.originalName ||
                value.title,
            });
            return;
          }
          const added: PostSlide[] = assets.map((asset) => ({
            url: asset.url,
            alt: asset.alt || asset.originalName,
            caption: "",
          }));
          if (added.length > 0) {
            patchCover({
              mode: "slider",
              slides: [...(value.coverConfig.slides ?? []), ...added],
            });
          }
        }}
      />
    </div>
  );
}
