"use client";

import React, { useRef, useState } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import {
  ArrowDown,
  ArrowUp,
  Images,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import PostSlider from "@/components/PostSlider/PostSlider";
import {
  PostSlide,
  SLIDER_EFFECT_OPTIONS,
  SliderEffect,
} from "@/types";
import MediaLibraryModal from "@/features/admin/media/components/MediaLibraryModal";
import { adminPostsApi } from "../../api/posts";
import styles from "./EditorNodes.module.scss";

export default function InlineSliderNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: ReactNodeViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [urlInput, setUrlInput] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMediaOpen, setIsMediaOpen] = useState(false);

  const slides = Array.isArray(node.attrs.slides)
    ? (node.attrs.slides as PostSlide[])
    : [];
  const effect = (node.attrs.effect as SliderEffect) || "slide";
  const autoplay = Boolean(node.attrs.autoplay);
  const autoplayDelayMs = Number(node.attrs.autoplayDelayMs ?? 4000);

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setIsUploading(true);
    setError(null);
    try {
      const uploaded: PostSlide[] = [];
      for (const file of files) {
        const res = await adminPostsApi.uploadMedia(file);
        uploaded.push({ url: res.url, alt: file.name, caption: "" });
      }
      updateAttributes({ slides: [...slides, ...uploaded] });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося завантажити фото",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAddUrl = () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    updateAttributes({
      slides: [...slides, { url: trimmed, alt: "", caption: "" }],
    });
    setUrlInput("");
  };

  const updateSlide = (index: number, patch: Partial<PostSlide>) => {
    const next = slides.map((s, idx) => (idx === index ? { ...s, ...patch } : s));
    updateAttributes({ slides: next });
  };

  const moveSlide = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updateAttributes({ slides: next });
  };

  const removeSlide = (index: number) => {
    updateAttributes({ slides: slides.filter((_, idx) => idx !== index) });
  };

  return (
    <NodeViewWrapper
      className={`${styles.nodeBox} ${selected ? styles.nodeSelected : ""}`}
      contentEditable={false}
    >
      <div className={styles.nodeHeader}>
        <span className={styles.nodeTitleGroup}>
          <Images size={16} /> Інлайн-слайдер зображень ({slides.length})
        </span>
        <div className={styles.nodeActions}>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.dangerBtn}`}
            onClick={deleteNode}
          >
            <Trash2 size={14} /> Видалити блок
          </button>
        </div>
      </div>

      <div
        draggable={false}
        data-node-interactive="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={styles.fieldRow}>
          <select
            className={`${styles.select} ${styles.compactInput}`}
          value={effect}
          onChange={(e) =>
            updateAttributes({ effect: e.target.value as SliderEffect })
          }
          aria-label="Ефект переходу слайдера"
        >
          {SLIDER_EFFECT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 text-sm px-2 cursor-pointer">
          <input
            type="checkbox"
            checked={autoplay}
            onChange={(e) => updateAttributes({ autoplay: e.target.checked })}
          />
          Автопрокрутка
        </label>

        {autoplay ? (
          <input
            type="number"
            min={1500}
            max={15000}
            step={500}
            value={autoplayDelayMs}
            onChange={(e) =>
              updateAttributes({ autoplayDelayMs: Number(e.target.value) || 4000 })
            }
            className={styles.input}
            style={{ width: 110 }}
            aria-label="Затримка автопрокрутки (мс)"
          />
        ) : null}
      </div>

      <div className={styles.fieldRow}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          hidden
          onChange={handleUploadFiles}
        />
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.primaryBtn}`}
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} />
          {isUploading ? "Завантаження..." : "Завантажити фото"}
        </button>

        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setIsMediaOpen(true)}
        >
          <Images size={14} /> Обрати з медіатеки
        </button>

        <input
          type="url"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Або вставте URL зображення..."
          className={`${styles.input} ${styles.compactInput}`}
        />
        <button type="button" className={styles.iconBtn} onClick={handleAddUrl}>
          <Plus size={14} /> Додати URL
        </button>
      </div>

      {error ? <p className={styles.errorText}>{error}</p> : null}

      {slides.map((slide, idx) => (
        <div key={`${slide.url}-${idx}`} className={styles.slideRow}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slide.url}
            alt={slide.alt || `Слайд ${idx + 1}`}
            className={styles.slideThumb}
          />
          <div className={styles.slideFields}>
            <input
              type="text"
              value={slide.caption ?? ""}
              onChange={(e) => updateSlide(idx, { caption: e.target.value })}
              placeholder="Підпис під слайдом (необов'язково)"
              className={styles.input}
            />
            <input
              type="text"
              value={slide.alt ?? ""}
              onChange={(e) => updateSlide(idx, { alt: e.target.value })}
              placeholder="Alt-опис для доступності"
              className={styles.input}
            />
          </div>
          <div className={styles.nodeActions}>
            <button
              type="button"
              className={styles.iconBtn}
              disabled={idx === 0}
              onClick={() => moveSlide(idx, -1)}
              aria-label="Перемістити вгору"
            >
              <ArrowUp size={14} />
            </button>
            <button
              type="button"
              className={styles.iconBtn}
              disabled={idx === slides.length - 1}
              onClick={() => moveSlide(idx, 1)}
              aria-label="Перемістити вниз"
            >
              <ArrowDown size={14} />
            </button>
            <button
              type="button"
              className={`${styles.iconBtn} ${styles.dangerBtn}`}
              onClick={() => removeSlide(idx)}
              aria-label="Видалити слайд"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      ))}
      </div>

      {slides.length > 0 ? (
        <PostSlider
          slides={slides}
          effect={effect}
          autoplay={autoplay}
          autoplayDelayMs={autoplayDelayMs}
          variant="inline"
        />
      ) : null}

      <MediaLibraryModal
        isOpen={isMediaOpen}
        onClose={() => setIsMediaOpen(false)}
        selectionMode="multiple"
        defaultType="image"
        onSelect={(assets) => {
          const added: PostSlide[] = assets.map((asset) => ({
            url: asset.url,
            alt: asset.alt || asset.originalName,
            caption: "",
          }));
          if (added.length > 0) {
            updateAttributes({ slides: [...slides, ...added] });
          }
        }}
      />
    </NodeViewWrapper>
  );
}
