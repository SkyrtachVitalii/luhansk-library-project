"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, FileDown, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { catalogApi } from "../api/catalog";
import type { CatalogRecordItem } from "../types/catalog.types";
import styles from "./CatalogWorkspace.module.scss";

export interface CatalogSelectedTabProps {
  selectedIds: number[];
  onRemove: (recno2: number) => void;
  onClear: () => void;
  onOpenDetail: (recno2: number) => void;
}

export default function CatalogSelectedTab({
  selectedIds,
  onRemove,
  onClear,
  onOpenDetail,
}: Readonly<CatalogSelectedTabProps>) {
  const [records, setRecords] = useState<CatalogRecordItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedIds.length === 0) {
      const frame = requestAnimationFrame(() => {
        setRecords([]);
        setError(null);
      });
      return () => cancelAnimationFrame(frame);
    }

    const controller = new AbortController();
    const frame = requestAnimationFrame(() => {
      setIsLoading(true);
      setError(null);
    });

    catalogApi
      .getRecordsBatch(selectedIds, controller.signal)
      .then((data) => {
        setRecords(data);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Не вдалося завантажити відібрані видання.",
        );
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => {
      cancelAnimationFrame(frame);
      controller.abort();
    };
  }, [selectedIds]);

  const handleExport = async () => {
    if (selectedIds.length === 0) return;
    setIsExporting(true);
    setError(null);
    try {
      const blob = await catalogApi.exportSelected(selectedIds);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "catalog-selected.doc";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Не вдалося сформувати файл експорту.",
      );
    } finally {
      setIsExporting(false);
    }
  };

  if (selectedIds.length === 0) {
    return (
      <div className={`${styles.cardSurface} text-center`}>
        <p className="m-0 text-[1rem] font-semibold text-foreground">
          Список відібраних видань порожній
        </p>
        <p className="mt-1.5 text-[0.875rem] text-muted-foreground">
          Позначте потрібні книги або статті прапорцем у результатах пошуку,
          щоб зберегти їх тут та експортувати в документ.
        </p>
      </div>
    );
  }

  return (
    <section
      aria-label="Відібрані видання"
      className="flex min-w-0 flex-col gap-3.5"
    >
      <div className="flex flex-col gap-2.5 rounded-[var(--radius)] border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <span className="text-[0.9375rem] font-semibold text-foreground">
          Відібрано видань: {selectedIds.length}
        </span>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={isExporting || isLoading}
            onClick={handleExport}
            className="cursor-pointer"
          >
            <FileDown className="h-4 w-4" aria-hidden="true" />
            <span>
              {isExporting ? "Формування..." : "Експортувати список (.doc)"}
            </span>
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={onClear}
            className="cursor-pointer"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Очистити все</span>
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[var(--radius)] border border-[var(--btn-danger-text)]/30 bg-[var(--btn-danger-bg)] p-3 text-[0.875rem] text-[var(--btn-danger-text)]"
        >
          {error}
        </div>
      )}

      {isLoading ? (
        <div className={`${styles.cardSurface} text-center text-muted-foreground`}>
          Завантаження відібраних записів...
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {records.map((item, idx) => (
            <article key={item.recno2} className={styles.resultCard}>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[0.75rem]">
                    <Badge variant="outline">#{idx + 1}</Badge>
                    {item.pressMarksTop && (
                      <Badge variant="secondary">{item.pressMarksTop}</Badge>
                    )}
                  </div>
                  {item.author && (
                    <div className="font-bold text-foreground break-words">
                      {item.author}
                    </div>
                  )}
                  <div className="text-[0.9375rem] text-foreground break-words">
                    {item.description || item.heading}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onOpenDetail(item.recno2)}
                    className="cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Картка</span>
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => onRemove(item.recno2)}
                    className="cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Видалити</span>
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
