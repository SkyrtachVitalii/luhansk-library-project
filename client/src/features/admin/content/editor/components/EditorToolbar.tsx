"use client";

import React, { useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  ChevronDown,
  Code,
  FileText,
  Highlighter,
  Image as ImageIcon,
  Images,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  MousePointerClick,
  Quote,
  Redo2,
  Sparkles,
  Strikethrough,
  Table as TableIcon,
  Underline,
  Undo2,
  Upload,
  Video as YoutubeIcon,
} from "lucide-react";
import {
  BLOCK_ANIMATION_OPTIONS,
  BlockAnimationPreset,
  POST_FONT_OPTIONS,
  POST_FONT_SIZES,
} from "@/types";
import MediaLibraryModal from "@/features/admin/media/components/MediaLibraryModal";
import { adminPostsApi } from "../../api/posts";
import styles from "./EditorToolbar.module.scss";

interface EditorToolbarProps {
  editor: Editor;
}

type ActivePanel = null | "link" | "image" | "youtube";

export default function EditorToolbar({ editor }: EditorToolbarProps) {
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [activePanel, setActivePanel] = useState<ActivePanel>(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [imageCaption, setImageCaption] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isMediaOpen, setIsMediaOpen] = useState(false);

  const currentHeadingValue = editor.isActive("heading", { level: 1 })
    ? "h1"
    : editor.isActive("heading", { level: 2 })
      ? "h2"
      : editor.isActive("heading", { level: 3 })
        ? "h3"
        : editor.isActive("heading", { level: 4 })
          ? "h4"
          : "p";

  const textStyleAttrs = editor.getAttributes("textStyle") as {
    fontFamily?: string;
    fontSize?: string;
    color?: string;
  };

  const handleHeadingChange = (value: string) => {
    if (value === "p") {
      editor.chain().focus().setParagraph().run();
      return;
    }
    const level = Number(value.replace("h", "")) as 1 | 2 | 3 | 4;
    editor.chain().focus().toggleHeading({ level }).run();
  };

  const handleApplyLink = () => {
    const trimmed = linkUrl.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().setLink({ href: trimmed }).run();
    }
    setActivePanel(null);
    setLinkUrl("");
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setUploadError(null);
    try {
      const res = await adminPostsApi.uploadMedia(file);
      editor
        .chain()
        .focus()
        .setImage({
          src: res.url,
          alt: imageAlt.trim() || file.name,
          title: imageCaption.trim() || undefined,
        })
        .run();
      setActivePanel(null);
      setImageAlt("");
      setImageCaption("");
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : "Не вдалося завантажити фото",
      );
    } finally {
      setIsUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const handleInsertImageUrl = () => {
    const trimmed = imageUrl.trim();
    if (!trimmed) return;
    editor
      .chain()
      .focus()
      .setImage({
        src: trimmed,
        alt: imageAlt.trim() || "Зображення",
        title: imageCaption.trim() || undefined,
      })
      .run();
    setActivePanel(null);
    setImageUrl("");
    setImageAlt("");
    setImageCaption("");
  };

  const handleInsertYoutube = () => {
    const trimmed = youtubeUrl.trim();
    if (!trimmed) return;
    editor.chain().focus().setYoutubeVideo({ src: trimmed }).run();
    setActivePanel(null);
    setYoutubeUrl("");
  };

  return (
    <div className={styles.toolbar}>
      {/* Ряд 1: Типографіка та форматування тексту */}
      <div className={styles.row}>
        <button
          type="button"
          className={styles.btn}
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Скасувати (Ctrl+Z)"
          aria-label="Скасувати"
        >
          <Undo2 size={16} />
        </button>
        <button
          type="button"
          className={styles.btn}
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Повторити (Ctrl+Y)"
          aria-label="Повторити"
        >
          <Redo2 size={16} />
        </button>

        <span className={styles.divider} />

        <select
          className={styles.select}
          value={currentHeadingValue}
          onChange={(e) => handleHeadingChange(e.target.value)}
          aria-label="Стиль абзацу"
        >
          <option value="p">Звичайний текст</option>
          <option value="h1">Заголовок H1</option>
          <option value="h2">Заголовок H2</option>
          <option value="h3">Підзаголовок H3</option>
          <option value="h4">Підзаголовок H4</option>
        </select>

        <select
          className={styles.select}
          value={textStyleAttrs.fontFamily ?? ""}
          onChange={(e) => {
            if (!e.target.value) {
              editor.chain().focus().unsetFontFamily().run();
            } else {
              editor.chain().focus().setFontFamily(e.target.value).run();
            }
          }}
          aria-label="Шрифт"
        >
          {POST_FONT_OPTIONS.map((font) => (
            <option key={font.label} value={font.value}>
              {font.label}
            </option>
          ))}
        </select>

        <select
          className={styles.select}
          value={textStyleAttrs.fontSize ?? ""}
          onChange={(e) => {
            if (!e.target.value) {
              editor.chain().focus().unsetFontSize().run();
            } else {
              editor.chain().focus().setFontSize(e.target.value).run();
            }
          }}
          aria-label="Розмір шрифту"
          style={{ width: 92 }}
        >
          <option value="">Розмір</option>
          {POST_FONT_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>

        <span className={styles.divider} />

        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("bold") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Жирний"
          aria-label="Жирний"
        >
          <Bold size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("italic") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Курсив"
          aria-label="Курсив"
        >
          <Italic size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("underline") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Підкреслений"
          aria-label="Підкреслений"
        >
          <Underline size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("strike") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Закреслений"
          aria-label="Закреслений"
        >
          <Strikethrough size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("code") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleCode().run()}
          title="Вбудований код"
          aria-label="Код"
        >
          <Code size={16} />
        </button>

        <label className={styles.colorLabel} title="Колір тексту">
          A
          <input
            type="color"
            value={textStyleAttrs.color || "#171717"}
            onChange={(e) =>
              editor.chain().focus().setColor(e.target.value).run()
            }
            aria-label="Колір тексту"
          />
        </label>

        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("highlight") ? styles.btnActive : ""}`}
          onClick={() =>
            editor.chain().focus().toggleHighlight({ color: "#fef08a" }).run()
          }
          title="Виділити маркером"
          aria-label="Маркер"
        >
          <Highlighter size={16} />
        </button>
      </div>

      {/* Ряд 2: Вирівнювання, списки, таблиці, медіа, кастомні блоки й анімація */}
      <div className={styles.row}>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive({ textAlign: "left" }) ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          title="По лівому краю"
          aria-label="По лівому краю"
        >
          <AlignLeft size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive({ textAlign: "center" }) ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          title="По центру"
          aria-label="По центру"
        >
          <AlignCenter size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive({ textAlign: "right" }) ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          title="По правому краю"
          aria-label="По правому краю"
        >
          <AlignRight size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive({ textAlign: "justify" }) ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().setTextAlign("justify").run()}
          title="По ширині"
          aria-label="По ширині"
        >
          <AlignJustify size={16} />
        </button>

        <span className={styles.divider} />

        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("bulletList") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Маркований список"
          aria-label="Маркований список"
        >
          <List size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("orderedList") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Нумерований список"
          aria-label="Нумерований список"
        >
          <ListOrdered size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("taskList") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          title="Чек-лист"
          aria-label="Чек-лист"
        >
          <CheckSquare size={16} />
        </button>
        <button
          type="button"
          className={`${styles.btn} ${editor.isActive("blockquote") ? styles.btnActive : ""}`}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title="Цитата"
          aria-label="Цитата"
        >
          <Quote size={16} />
        </button>
        <button
          type="button"
          className={styles.btn}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          title="Роздільна лінія"
          aria-label="Роздільна лінія"
        >
          <Minus size={16} />
        </button>

        <span className={styles.divider} />

        <button
          type="button"
          className={`${styles.btn} ${activePanel === "link" || editor.isActive("link") ? styles.btnActive : ""}`}
          onClick={() => {
            const existingHref =
              (editor.getAttributes("link") as { href?: string }).href ?? "";
            setLinkUrl(existingHref);
            setActivePanel(activePanel === "link" ? null : "link");
          }}
          title="Вставити / змінити посилання"
        >
          <Link2 size={15} /> Посилання
        </button>

        <button
          type="button"
          className={`${styles.btn} ${activePanel === "image" ? styles.btnActive : ""}`}
          onClick={() =>
            setActivePanel(activePanel === "image" ? null : "image")
          }
          title="Вставити зображення"
        >
          <ImageIcon size={15} /> Фото
        </button>

        <button
          type="button"
          className={`${styles.btn} ${activePanel === "youtube" ? styles.btnActive : ""}`}
          onClick={() =>
            setActivePanel(activePanel === "youtube" ? null : "youtube")
          }
          title="Вставити YouTube-відео"
        >
          <YoutubeIcon size={15} /> YouTube
        </button>

        <button
          type="button"
          className={styles.btn}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
              .run()
          }
          title="Вставити таблицю 3×3"
        >
          <TableIcon size={15} /> Таблиця
        </button>

        {editor.isActive("table") ? (
          <>
            <button
              type="button"
              className={styles.btn}
              onClick={() => editor.chain().focus().addRowAfter().run()}
            >
              +Рядок
            </button>
            <button
              type="button"
              className={styles.btn}
              onClick={() => editor.chain().focus().addColumnAfter().run()}
            >
              +Стовпець
            </button>
            <button
              type="button"
              className={styles.btn}
              onClick={() => editor.chain().focus().deleteRow().run()}
            >
              −Рядок
            </button>
            <button
              type="button"
              className={styles.btn}
              onClick={() => editor.chain().focus().deleteColumn().run()}
            >
              −Стовпець
            </button>
            <button
              type="button"
              className={styles.btn}
              onClick={() => editor.chain().focus().deleteTable().run()}
            >
              Вид. таблицю
            </button>
          </>
        ) : null}

        <span className={styles.divider} />

        <button
          type="button"
          className={styles.btn}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertContent({
                type: "inlineSlider",
                attrs: { slides: [], effect: "slide", autoplay: false, autoplayDelayMs: 4000 },
              })
              .run()
          }
          title="Вбудувати Swiper-слайдер у текст"
        >
          <Images size={15} /> Слайдер
        </button>

        <button
          type="button"
          className={styles.btn}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertContent({
                type: "linkPreview",
                attrs: { url: "", title: "", description: "", image: "", siteName: "" },
              })
              .run()
          }
          title="Картка посилання з прев’ю"
        >
          <Link2 size={15} /> Картка-лінком
        </button>

        <button
          type="button"
          className={styles.btn}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertContent({
                type: "callout",
                attrs: { variant: "info" },
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Важлива інформація..." }],
                  },
                ],
              })
              .run()
          }
          title="Інфо-блок"
        >
          <Info size={15} /> Інфо-блок
        </button>

        <button
          type="button"
          className={styles.btn}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertContent({
                type: "accordion",
                attrs: { title: "Розгорнути детальніше" },
                content: [
                  {
                    type: "paragraph",
                    content: [{ type: "text", text: "Вміст секції..." }],
                  },
                ],
              })
              .run()
          }
          title="Акордеон"
        >
          <ChevronDown size={15} /> Акордеон
        </button>

        <button
          type="button"
          className={styles.btn}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertContent({
                type: "ctaButton",
                attrs: {
                  label: "Дізнатися більше",
                  href: "https://",
                  variant: "primary",
                  align: "left",
                  openInNewTab: true,
                },
              })
              .run()
          }
          title="Кнопка дії"
        >
          <MousePointerClick size={15} /> Кнопка
        </button>

        <button
          type="button"
          className={styles.btn}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertContent({
                type: "documentCard",
                attrs: { url: "", title: "Документ", description: "", fileLabel: "PDF" },
              })
              .run()
          }
          title="PDF / Документ"
        >
          <FileText size={15} /> PDF
        </button>

        <span className={styles.divider} />

        <label className="inline-flex items-center gap-1 text-xs">
          <Sparkles size={14} />
          <select
            className={styles.select}
            defaultValue="none"
            onChange={(e) =>
              editor
                .chain()
                .focus()
                .setBlockAnimation(e.target.value as BlockAnimationPreset)
                .run()
            }
            aria-label="Анімація появи активного блоку"
          >
            {BLOCK_ANIMATION_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Контекстні панелі вставки */}
      {activePanel === "link" ? (
        <div className={styles.popover}>
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://... або /e-catalog"
            className={styles.popoverInput}
          />
          <button
            type="button"
            className={styles.popoverBtn}
            onClick={handleApplyLink}
          >
            Застосувати
          </button>
          <button
            type="button"
            className={styles.popoverCancel}
            onClick={() => {
              editor.chain().focus().unsetLink().run();
              setActivePanel(null);
            }}
          >
            Зняти лінк
          </button>
          <button
            type="button"
            className={styles.popoverCancel}
            onClick={() => setActivePanel(null)}
          >
            Закрити
          </button>
        </div>
      ) : null}

      {activePanel === "image" ? (
        <div className={styles.popover}>
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={handleUploadImage}
          />
          <button
            type="button"
            className={styles.popoverBtn}
            disabled={isUploading}
            onClick={() => imageInputRef.current?.click()}
          >
            <Upload size={14} className="inline mr-1" />
            {isUploading ? "Завантаження..." : "Завантажити у Cloudinary"}
          </button>
          <button
            type="button"
            className={styles.popoverCancel}
            onClick={() => setIsMediaOpen(true)}
          >
            <Images size={14} className="inline mr-1" /> Медіатека
          </button>
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="Або URL зображення..."
            className={styles.popoverInput}
          />
          <input
            type="text"
            value={imageAlt}
            onChange={(e) => setImageAlt(e.target.value)}
            placeholder="Alt"
            className={styles.popoverInput}
            style={{ maxWidth: 140 }}
          />
          <input
            type="text"
            value={imageCaption}
            onChange={(e) => setImageCaption(e.target.value)}
            placeholder="Підпис"
            className={styles.popoverInput}
            style={{ maxWidth: 160 }}
          />
          <button
            type="button"
            className={styles.popoverBtn}
            disabled={!imageUrl.trim()}
            onClick={handleInsertImageUrl}
          >
            Вставити URL
          </button>
          <button
            type="button"
            className={styles.popoverCancel}
            onClick={() => setActivePanel(null)}
          >
            Закрити
          </button>
          {uploadError ? (
            <span className="text-xs text-red-600">{uploadError}</span>
          ) : null}
        </div>
      ) : null}

      {activePanel === "youtube" ? (
        <div className={styles.popover}>
          <input
            type="url"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=... або https://youtu.be/..."
            className={styles.popoverInput}
          />
          <button
            type="button"
            className={styles.popoverBtn}
            disabled={!youtubeUrl.trim()}
            onClick={handleInsertYoutube}
          >
            Вставити відео
          </button>
          <button
            type="button"
            className={styles.popoverCancel}
            onClick={() => setActivePanel(null)}
          >
            Закрити
          </button>
        </div>
      ) : null}

      <MediaLibraryModal
        isOpen={isMediaOpen}
        onClose={() => setIsMediaOpen(false)}
        selectionMode="single"
        defaultType="image"
        onSelect={(assets) => {
          const picked = assets[0];
          if (!picked) return;
          editor
            .chain()
            .focus()
            .setImage({
              src: picked.url,
              alt: imageAlt.trim() || picked.alt || picked.originalName,
              title: imageCaption.trim() || undefined,
            })
            .run();
          setActivePanel(null);
          setImageAlt("");
          setImageCaption("");
        }}
      />
    </div>
  );
}
