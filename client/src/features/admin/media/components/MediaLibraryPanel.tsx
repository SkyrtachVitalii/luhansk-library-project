"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  FileText,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  formatFileSize,
  getCloudinaryThumbnailUrl,
  IMediaAsset,
  MEDIA_ACCEPTED_EXTENSIONS,
  MEDIA_FOLDER_PRESETS,
  MediaFilterType,
  MediaUsagePost,
} from "@/types";
import { adminMediaApi, MediaInUseError } from "../api/media";
import styles from "./MediaLibraryPanel.module.scss";

export interface MediaLibraryPanelProps {
  isAdmin?: boolean;
  selectionMode?: "none" | "single" | "multiple";
  defaultType?: MediaFilterType;
  onConfirmSelection?: (assets: IMediaAsset[]) => void;
  onCancelSelection?: () => void;
  onCloseModal?: () => void;
}

const TYPE_OPTIONS: ReadonlyArray<{ value: MediaFilterType; label: string }> = [
  { value: "all", label: "Усі" },
  { value: "image", label: "Фото" },
  { value: "pdf", label: "PDF" },
  { value: "file", label: "Документи / архіви" },
];

export default function MediaLibraryPanel({
  isAdmin = false,
  selectionMode = "none",
  defaultType = "all",
  onConfirmSelection,
  onCancelSelection,
  onCloseModal,
}: MediaLibraryPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [assets, setAssets] = useState<IMediaAsset[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [filterType, setFilterType] = useState<MediaFilterType>(defaultType);
  const [filterFolder, setFilterFolder] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [uploadFolder, setUploadFolder] = useState("luhansk_library_images");
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [selectedMap, setSelectedMap] = useState<Record<number, IMediaAsset>>(
    {},
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [conflictState, setConflictState] = useState<{
    asset: IMediaAsset;
    usedInPosts: MediaUsagePost[];
  } | null>(null);

  const fetchMediaList = useCallback(async () => {
    try {
      const res = await adminMediaApi.getMedia({
        page,
        limit: 24,
        type: filterType,
        folder: filterFolder || undefined,
        search: appliedSearch || undefined,
      });
      setAssets(res.data);
      setTotalPages(Math.max(1, res.numberOfPages));
      setTotalItems(res.totalItems);
      setFolders(res.folders ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Не вдалося завантажити медіатеку",
      );
    } finally {
      setIsLoading(false);
    }
  }, [page, filterType, filterFolder, appliedSearch]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      if (!active) return;
      await fetchMediaList();
    };
    void run();
    return () => {
      active = false;
    };
  }, [fetchMediaList]);

  const handleUploadFiles = async (files: File[]) => {
    if (files.length === 0) return;
    setIsUploading(true);
    setError(null);
    setNotice(null);
    try {
      const uploaded: IMediaAsset[] = [];
      for (const file of files) {
        const asset = await adminMediaApi.uploadMediaAsset(file, {
          folder: uploadFolder,
        });
        uploaded.push(asset);
      }
      setNotice(`Завантажено файлів: ${uploaded.length}`);
      setPage(1);
      await fetchMediaList();

      if (selectionMode === "single" && uploaded[0]) {
        setSelectedMap({ [uploaded[0].id]: uploaded[0] });
      } else if (selectionMode === "multiple") {
        setSelectedMap((prev) => {
          const next = { ...prev };
          for (const item of uploaded) next[item.id] = item;
          return next;
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не вдалося завантажити файл",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    setError(null);
    setNotice(null);
    try {
      const res = await adminMediaApi.syncCloudinary();
      setNotice(
        `Синхронізацію завершено: переглянуто ${res.scanned}, додано ${res.created}, оновлено ${res.updated}.`,
      );
      setPage(1);
      await fetchMediaList();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Помилка синхронізації з Cloudinary",
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDelete = async (asset: IMediaAsset, force = false) => {
    if (!force) {
      const confirmed = window.confirm(
        `Видалити «${asset.originalName}» із Cloudinary та бази даних?`,
      );
      if (!confirmed) return;
    }

    setError(null);
    setNotice(null);
    try {
      await adminMediaApi.deleteMedia(asset.id, force);
      setConflictState(null);
      setSelectedMap((prev) => {
        if (!(asset.id in prev)) return prev;
        const next = { ...prev };
        delete next[asset.id];
        return next;
      });
      setNotice(`Файл «${asset.originalName}» видалено.`);
      await fetchMediaList();
    } catch (err) {
      if (err instanceof MediaInUseError) {
        setConflictState({ asset, usedInPosts: err.usedInPosts });
        return;
      }
      setError(
        err instanceof Error ? err.message : "Не вдалося видалити медіафайл",
      );
    }
  };

  const toggleSelect = (asset: IMediaAsset) => {
    if (selectionMode === "none") return;

    if (selectionMode === "single") {
      setSelectedMap((prev) =>
        prev[asset.id] ? {} : { [asset.id]: asset },
      );
      return;
    }

    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[asset.id]) {
        delete next[asset.id];
      } else {
        next[asset.id] = asset;
      }
      return next;
    });
  };

  const handleCopyUrl = async (asset: IMediaAsset) => {
    try {
      await navigator.clipboard?.writeText(asset.url);
      setCopiedId(asset.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setNotice(`URL файлу: ${asset.url}`);
    }
  };

  const selectedAssets = Object.values(selectedMap);

  return (
    <div className={styles.panel}>
      <div className={styles.headerRow}>
        <div>
          <h1 className={styles.title}>Медіатека Cloudinary ({totalItems})</h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Перегляд, завантаження, вставка в публікації та видалення файлів.
          </p>
        </div>

        <div className={styles.headerActions}>
          {isAdmin ? (
            <button
              type="button"
              className={styles.btn}
              disabled={isSyncing}
              onClick={() => void handleSync()}
            >
              <RefreshCw size={15} />
              {isSyncing ? "Синхронізація..." : "Синхронізувати з Cloudinary"}
            </button>
          ) : null}

          <button
            type="button"
            className={`${styles.btn} ${styles.btnPrimary}`}
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} />
            {isUploading ? "Завантаження..." : "Завантажити файли"}
          </button>

          {onCloseModal ? (
            <button
              type="button"
              className={styles.closeBtn}
              onClick={onCloseModal}
              aria-label="Закрити медіатеку"
            >
              <X size={18} />
            </button>
          ) : null}
        </div>
      </div>

      {/* Зона перетягування / вибору папки для завантаження */}
      <div
        className={`${styles.dropzone} ${isDragOver ? styles.dropzoneActive : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          const dropped = Array.from(e.dataTransfer.files ?? []);
          void handleUploadFiles(dropped);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={MEDIA_ACCEPTED_EXTENSIONS}
          multiple
          hidden
          onChange={(e) =>
            void handleUploadFiles(Array.from(e.target.files ?? []))
          }
        />
        <div className="text-sm text-[var(--muted-foreground)]">
          Перетягніть фото, PDF чи документи сюди або натисніть «Завантажити файли» (до 4 MB на файл).
        </div>
        <label className="inline-flex items-center gap-2 text-sm">
          <span>Папка:</span>
          <select
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            className={styles.select}
            aria-label="Папка для завантаження"
          >
            {MEDIA_FOLDER_PRESETS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Панель фільтрів */}
      <div className={styles.filtersBar}>
        <div className={styles.typePills}>
          {TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`${styles.pill} ${filterType === opt.value ? styles.pillActive : ""}`}
              onClick={() => {
                setIsLoading(true);
                setFilterType(opt.value);
                setPage(1);
              }}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <form
          className={styles.searchGroup}
          onSubmit={(e) => {
            e.preventDefault();
            setIsLoading(true);
            setAppliedSearch(searchInput.trim());
            setPage(1);
          }}
        >
          <select
            value={filterFolder}
            onChange={(e) => {
              setIsLoading(true);
              setFilterFolder(e.target.value);
              setPage(1);
            }}
            className={styles.select}
            aria-label="Фільтр по папці"
          >
            <option value="">Усі папки</option>
            {folders.map((folder) => (
              <option key={folder} value={folder}>
                {folder}
              </option>
            ))}
          </select>

          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Пошук за назвою..."
            className={`${styles.input} ${styles.searchInput}`}
            aria-label="Пошук файлів"
          />

          <button type="submit" className={styles.btn}>
            <Search size={15} /> Знайти
          </button>
        </form>
      </div>

      {error ? (
        <div className="p-3 rounded-lg bg-[var(--btn-danger-bg)] text-[var(--btn-danger-text)] text-sm">
          {error}
        </div>
      ) : null}

      {notice ? (
        <div className="p-3 rounded-lg bg-[var(--btn-info-bg)] text-[var(--btn-info-text)] text-sm">
          {notice}
        </div>
      ) : null}

      {conflictState ? (
        <div className={styles.conflictBox}>
          <div className="font-semibold text-sm">
            Файл «{conflictState.asset.originalName}» використовується у таких публікаціях:
          </div>
          <ul className="list-disc pl-5 text-sm">
            {conflictState.usedInPosts.map((post) => (
              <li key={post.id}>
                <Link
                  href={`/admin/edit-post/${post.id}`}
                  className="underline font-medium"
                >
                  {post.title} (#{post.id})
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={`${styles.btn} ${styles.btnDanger}`}
              onClick={() => void handleDelete(conflictState.asset, true)}
            >
              Все одно видалити з Cloudinary
            </button>
            <button
              type="button"
              className={styles.btn}
              onClick={() => setConflictState(null)}
            >
              Скасувати
            </button>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="py-12 text-center text-[var(--muted-foreground)]">
          Завантаження медіафайлів...
        </div>
      ) : assets.length === 0 ? (
        <div className="py-12 text-center text-[var(--muted-foreground)] flex flex-col items-center gap-3">
          <p>
            Файлів за обраними фільтрами не знайдено. Завантажте нові або виконайте синхронізацію з Cloudinary.
          </p>
          {isAdmin &&
          !appliedSearch &&
          !filterFolder &&
          filterType === "all" ? (
            <button
              type="button"
              className={styles.btn}
              disabled={isSyncing}
              onClick={() => void handleSync()}
            >
              <RefreshCw size={15} />
              {isSyncing ? "Синхронізація..." : "Синхронізувати з Cloudinary"}
            </button>
          ) : null}
        </div>
      ) : (
        <div className={styles.grid}>
          {assets.map((asset) => {
            const isSelected = Boolean(selectedMap[asset.id]);
            const isImage = asset.resourceType === "image";
            const ext =
              asset.originalName.split(".").pop()?.toUpperCase() ||
              asset.mimeType.split("/").pop()?.toUpperCase() ||
              "FILE";

            return (
              <div
                key={asset.id}
                className={`${styles.card} ${
                  selectionMode !== "none" ? styles.cardSelectable : ""
                } ${isSelected ? styles.cardSelected : ""}`}
                onClick={() => toggleSelect(asset)}
              >
                <div className={styles.thumbBox}>
                  {isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={getCloudinaryThumbnailUrl(asset.url, 360)}
                      alt={asset.alt || asset.originalName}
                      loading="lazy"
                    />
                  ) : (
                    <div className={styles.filePlaceholder}>
                      <FileText size={32} />
                      <span className={styles.mimeBadge}>{ext}</span>
                    </div>
                  )}

                  {isSelected ? (
                    <span className={styles.selectBadge} aria-label="Обрано">
                      <Check size={15} />
                    </span>
                  ) : null}
                </div>

                <div className={styles.cardBody}>
                  <div className={styles.fileName} title={asset.originalName}>
                    {asset.originalName}
                  </div>
                  <div className={styles.metaText}>
                    {formatFileSize(asset.bytes)}
                    {asset.width && asset.height
                      ? ` · ${asset.width}×${asset.height}`
                      : ""}
                  </div>
                  <div className={styles.metaText}>{asset.folder}</div>
                </div>

                <div
                  className={styles.cardFooter}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className={styles.iconBtn}
                    onClick={() => void handleCopyUrl(asset)}
                    title="Копіювати URL"
                  >
                    <Copy size={13} />
                    {copiedId === asset.id ? "Скопійовано" : "URL"}
                  </button>

                  <button
                    type="button"
                    className={`${styles.iconBtn} ${styles.btnDanger}`}
                    onClick={() => void handleDelete(asset, false)}
                    aria-label={`Видалити ${asset.originalName}`}
                  >
                    <Trash2 size={13} /> Видалити
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {totalPages > 1 ? (
        <div className={styles.paginationRow}>
          <button
            type="button"
            className={styles.btn}
            disabled={page <= 1}
            onClick={() => {
              setIsLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
          >
            Попередня
          </button>
          <span className="text-sm text-[var(--muted-foreground)]">
            Сторінка {page} з {totalPages}
          </span>
          <button
            type="button"
            className={styles.btn}
            disabled={page >= totalPages}
            onClick={() => {
              setIsLoading(true);
              setPage((p) => Math.min(totalPages, p + 1));
            }}
          >
            Наступна
          </button>
        </div>
      ) : null}

      {selectionMode !== "none" ? (
        <div className={styles.selectionFooter}>
          <span className="text-sm font-medium">
            Обрано файлів: {selectedAssets.length}
          </span>
          <div className="flex gap-2">
            {onCancelSelection ? (
              <button
                type="button"
                className={styles.btn}
                onClick={onCancelSelection}
              >
                Скасувати
              </button>
            ) : null}
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={selectedAssets.length === 0}
              onClick={() => onConfirmSelection?.(selectedAssets)}
            >
              Вставити обрані ({selectedAssets.length})
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
