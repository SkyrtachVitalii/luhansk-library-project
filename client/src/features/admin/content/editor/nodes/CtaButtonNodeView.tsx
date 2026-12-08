"use client";

import React from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { ExternalLink, MousePointerClick, Trash2 } from "lucide-react";
import type { CtaButtonVariant } from "@/types";
import styles from "./EditorNodes.module.scss";

function isValidPreviewHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;

  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 31 || code === 127) return false;
  }

  if (trimmed.startsWith("/")) {
    return !trimmed.startsWith("//");
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return Boolean(parsed.hostname);
    }
    return parsed.protocol === "mailto:" || parsed.protocol === "tel:";
  } catch {
    return false;
  }
}

export default function CtaButtonNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: ReactNodeViewProps) {
  const label = String(node.attrs.label ?? "Дізнатися більше");
  const href = String(node.attrs.href ?? "");
  const variant: CtaButtonVariant =
    node.attrs.variant === "secondary" || node.attrs.variant === "outline"
      ? node.attrs.variant
      : "primary";
  const rawAlign = String(node.attrs.align ?? "left");
  const safeAlign: "left" | "center" | "right" =
    rawAlign === "center" || rawAlign === "right" ? rawAlign : "left";
  const openInNewTab = node.attrs.openInNewTab !== false;

  const trimmedLabel = label.trim();
  const trimmedHref = href.trim();
  const hasValidHref = isValidPreviewHref(href);

  return (
    <NodeViewWrapper
      className={`${styles.nodeBox} ${selected ? styles.nodeSelected : ""}`}
      contentEditable={false}
    >
      <div className={styles.nodeHeader}>
        <span className={styles.nodeTitleGroup}>
          <MousePointerClick size={16} /> Кнопка дії (CTA)
        </span>
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.dangerBtn}`}
          onClick={deleteNode}
        >
          <Trash2 size={14} /> Видалити
        </button>
      </div>

      <div
        draggable={false}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={styles.fieldRow}>
          <label className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Текст кнопки</span>
            <input
              type="text"
              value={label}
              onChange={(e) => updateAttributes({ label: e.target.value })}
              placeholder="Наприклад: Перейти до каталогу"
              className={styles.input}
            />
          </label>
          <label className={styles.fieldGroup}>
            <span className={styles.fieldLabel}>Посилання (URL)</span>
            <input
              type="url"
              value={href}
              onChange={(e) => updateAttributes({ href: e.target.value })}
              placeholder="https://... або /e-catalog"
              className={styles.input}
            />
          </label>
        </div>

        <div className={styles.fieldRow}>
          <select
            value={variant}
            onChange={(e) =>
              updateAttributes({ variant: e.target.value as CtaButtonVariant })
            }
            className={`${styles.select} ${styles.compactInput}`}
            aria-label="Стиль кнопки"
          >
            <option value="primary">Основна (Акцент)</option>
            <option value="secondary">Вторинна (Сіра)</option>
            <option value="outline">Контурна (Outline)</option>
          </select>

          <select
            value={safeAlign}
            onChange={(e) => updateAttributes({ align: e.target.value })}
            className={`${styles.select} ${styles.compactInput}`}
            aria-label="Вирівнювання кнопки"
          >
            <option value="left">Ліворуч</option>
            <option value="center">По центру</option>
            <option value="right">Праворуч</option>
          </select>

          <label className="inline-flex items-center gap-2 text-sm px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={openInNewTab}
              onChange={(e) =>
                updateAttributes({ openInNewTab: e.target.checked })
              }
            />
            У новій вкладці
          </label>
        </div>
      </div>

      <div className={styles.ctaPreviewSection}>
        <div className={styles.ctaPreviewHeader}>
          <span>Попередній перегляд кнопки</span>
          <span>
            {trimmedHref || "URL не вказано"} ·{" "}
            {openInNewTab ? "Нова вкладка" : "Поточна вкладка"}
          </span>
        </div>

        <div
          className={styles.ctaPreviewCanvas}
          style={{ textAlign: safeAlign }}
          data-testid="cta-preview-canvas"
        >
          <span
            className={`${styles.ctaPreviewBtn} ${styles[`ctaPreview_${variant}`]} ${
              trimmedLabel ? "" : styles.ctaPreviewBtnMuted
            }`}
            data-testid="cta-preview-button"
          >
            <span>{trimmedLabel || "Текст кнопки"}</span>
            {openInNewTab ? (
              <ExternalLink size={15} aria-hidden="true" />
            ) : null}
          </span>
        </div>

        {!hasValidHref ? (
          <p className={styles.ctaPreviewWarn}>
            Вкажіть коректне посилання (наприклад, https://... або /e-catalog), інакше кнопка не відобразиться на сторінці.
          </p>
        ) : null}
      </div>
    </NodeViewWrapper>
  );
}
