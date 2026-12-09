"use client";

import React, { useRef, useState } from "react";
import { NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { FileText, FolderOpen, Trash2, Upload } from "lucide-react";
import { MEDIA_ACCEPTED_EXTENSIONS } from "@/types";
import MediaLibraryModal from "@/features/admin/media/components/MediaLibraryModal";
import { adminPostsApi } from "../../api/posts";
import styles from "./EditorNodes.module.scss";

export default function DocumentCardNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: ReactNodeViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isMediaOpen, setIsMediaOpen] = useState(false);

  const url = String(node.attrs.url ?? "");
  const title = String(node.attrs.title ?? "Документ");
  const description = String(node.attrs.description ?? "");
  const fileLabel = String(node.attrs.fileLabel ?? "PDF");

  const handleUploadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setError(null);
    try {
      const res = await adminPostsApi.uploadMedia(file);
      updateAttributes({
        url: res.url,
        title: title === "Документ" ? file.name.replace(/\.pdf$/i, "") : title,
        fileLabel: file.name.split(".").pop()?.toUpperCase() || "PDF",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Помилка завантаження PDF");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <NodeViewWrapper
      className={`${styles.nodeBox} ${selected ? styles.nodeSelected : ""}`}
      contentEditable={false}
    >
      <div className={styles.nodeHeader}>
        <span className={styles.nodeTitleGroup}>
          <FileText size={16} /> Картка документа / PDF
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
            ref={fileInputRef}
          type="file"
          accept={MEDIA_ACCEPTED_EXTENSIONS}
          hidden
          onChange={handleUploadPdf}
        />
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.primaryBtn}`}
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} />
          {isUploading ? "Завантаження..." : "Завантажити файл"}
        </button>
        <button
          type="button"
          className={styles.iconBtn}
          onClick={() => setIsMediaOpen(true)}
        >
          <FolderOpen size={14} /> Обрати з медіатеки
        </button>
        <input
          type="url"
          value={url}
          onChange={(e) => updateAttributes({ url: e.target.value })}
          placeholder="Або URL документа..."
          className={`${styles.input} ${styles.compactInput}`}
        />
      </div>

      {error ? <p className={styles.errorText}>{error}</p> : null}

      <div className={styles.fieldRow}>
        <input
          type="text"
          value={title}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="Назва документа"
          className={`${styles.input} ${styles.compactInput}`}
        />
        <input
          type="text"
          value={fileLabel}
          onChange={(e) => updateAttributes({ fileLabel: e.target.value })}
          placeholder="Бейдж (PDF, DOCX)"
          className={styles.input}
          style={{ width: 110 }}
        />
      </div>

        <input
          type="text"
          value={description}
          onChange={(e) => updateAttributes({ description: e.target.value })}
          placeholder="Короткий опис документа (необов’язково)"
          className={styles.input}
        />
      </div>

      <MediaLibraryModal
        isOpen={isMediaOpen}
        onClose={() => setIsMediaOpen(false)}
        selectionMode="single"
        defaultType="file"
        onSelect={(assets) => {
          const picked = assets[0];
          if (!picked) return;
          const ext =
            picked.originalName.split(".").pop()?.toUpperCase() || "FILE";
          updateAttributes({
            url: picked.url,
            title:
              title === "Документ"
                ? picked.originalName.replace(/\.[^.]+$/, "")
                : title,
            fileLabel: ext,
          });
        }}
      />
    </NodeViewWrapper>
  );
}
