"use client";

import React, { useState } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { Link2, RefreshCw, Trash2 } from "lucide-react";
import { adminPostsApi } from "../../api/posts";
import styles from "./EditorNodes.module.scss";

export default function LinkPreviewNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: ReactNodeViewProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url = String(node.attrs.url ?? "");
  const title = String(node.attrs.title ?? "");
  const description = String(node.attrs.description ?? "");
  const image = String(node.attrs.image ?? "");
  const siteName = String(node.attrs.siteName ?? "");

  const handleFetchPreview = async () => {
    if (!url.trim()) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await adminPostsApi.fetchLinkPreview(url.trim());
      updateAttributes({
        url: data.url,
        title: data.title,
        description: data.description,
        image: data.image,
        siteName: data.siteName,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не вдалося підтягнути дані посилання",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <NodeViewWrapper
      className={`${styles.nodeBox} ${selected ? styles.nodeSelected : ""}`}
      contentEditable={false}
    >
      <div className={styles.nodeHeader}>
        <span className={styles.nodeTitleGroup}>
          <Link2 size={16} /> Картка посилання (Link Preview)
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
        data-node-interactive="true"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className={styles.fieldRow}>
          <input
            type="url"
            value={url}
          onChange={(e) => updateAttributes({ url: e.target.value })}
          placeholder="https://example.com/article"
          className={`${styles.input} ${styles.compactInput}`}
        />
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.primaryBtn}`}
          disabled={isLoading || !url.trim()}
          onClick={handleFetchPreview}
        >
          <RefreshCw size={14} />
          {isLoading ? "Завантаження..." : "Підтягнути прев’ю"}
        </button>
      </div>

      {error ? <p className={styles.errorText}>{error}</p> : null}

      <div className={styles.fieldRow}>
        <input
          type="text"
          value={title}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="Заголовок картки"
          className={`${styles.input} ${styles.compactInput}`}
        />
        <input
          type="text"
          value={siteName}
          onChange={(e) => updateAttributes({ siteName: e.target.value })}
          placeholder="Назва сайту / джерела"
          className={`${styles.input} ${styles.compactInput}`}
        />
      </div>

      <div className={styles.fieldRow}>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => updateAttributes({ description: e.target.value })}
          placeholder="Короткий опис посилання"
          className={styles.textarea}
        />
      </div>

        <input
          type="url"
          value={image}
          onChange={(e) => updateAttributes({ image: e.target.value })}
          placeholder="URL зображення-мініатюри (необов’язково)"
          className={styles.input}
        />
      </div>
    </NodeViewWrapper>
  );
}
