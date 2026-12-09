"use client";

import React from "react";
import Image from "next/image";
import {
  ArrowDownAZ,
  ArrowUpAZ,
  BookOpen,
  CheckSquare,
  Download,
  ExternalLink,
  Lock,
} from "lucide-react";
import Pagination from "@/components/Pagination/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { catalogApi } from "../api/catalog";
import type {
  CatalogRecordItem,
  CatalogSearchResult,
  CatalogSortField,
  CatalogSortOption,
  CatalogSortOrder,
} from "../types/catalog.types";
import styles from "./CatalogWorkspace.module.scss";

export interface CatalogResultsListProps {
  result: CatalogSearchResult;
  sortOptions: readonly CatalogSortOption[];
  sortBy?: CatalogSortField;
  sortOrder: CatalogSortOrder;
  isAuthenticated: boolean;
  isStaff: boolean;
  isSelected: (recno2: number) => boolean;
  onToggleSelect: (recno2: number) => void;
  onSelectAllOnPage: (ids: number[]) => void;
  onOpenDetail: (recno2: number) => void;
  onPageChange: (page: number) => void;
  onSortChange: (sortBy: CatalogSortField | undefined, sortOrder: CatalogSortOrder) => void;
  onRequireLogin: () => void;
}

export default function CatalogResultsList({
  result,
  sortOptions,
  sortBy,
  sortOrder,
  isAuthenticated,
  isStaff,
  isSelected,
  onToggleSelect,
  onSelectAllOnPage,
  onOpenDetail,
  onPageChange,
  onSortChange,
  onRequireLogin,
}: Readonly<CatalogResultsListProps>) {
  const { items, meta } = result;
  const startIndex = (meta.page - 1) * meta.limit;

  const renderElectronicLinks = (item: CatalogRecordItem) => {
    if (item.electronicResources.length === 0) return null;

    return (
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Badge variant="info">Електронний ресурс</Badge>

        {item.electronicResources.map((res, idx) => {
          if (res.type === "url" && res.url) {
            return (
              <a
                key={`${res.recno}-${idx}`}
                href={res.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1 rounded-[var(--radius)] border border-border bg-secondary px-2.5 py-1 text-[0.8125rem] font-medium text-foreground no-underline transition-colors hover:bg-muted break-all"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{res.label}</span>
              </a>
            );
          }

          if (res.type === "file") {
            if (isAuthenticated) {
              return (
                <a
                  key={`${res.recno}-${idx}`}
                  href={catalogApi.getFileDownloadUrl(res.recno)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 rounded-[var(--radius)] border border-primary/30 bg-primary/10 px-2.5 py-1 text-[0.8125rem] font-medium text-primary no-underline transition-colors hover:bg-primary/20 break-words"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{res.label}</span>
                </a>
              );
            }

            return (
              <button
                key={`${res.recno}-${idx}`}
                type="button"
                onClick={onRequireLogin}
                className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-[var(--radius)] border border-border bg-secondary px-2.5 py-1 text-[0.8125rem] font-medium text-foreground transition-colors hover:bg-muted break-words"
                title="Увійдіть до акаунта читача, щоб завантажити файл"
              >
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{res.label} (Увійти)</span>
              </button>
            );
          }

          return null;
        })}
      </div>
    );
  };

  return (
    <section
      id="catalog-results"
      aria-label="Результати пошуку в каталозі"
      className="flex min-w-0 flex-col gap-3.5"
    >
      <div className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-4">
        <div className="text-[0.9375rem] font-medium text-foreground">
          Знайдено записів:{" "}
          <span className="font-bold text-primary">{meta.total}</span>
          {meta.totalPages > 1 && (
            <span className="ml-2 text-[0.8125rem] text-muted-foreground">
              (стор. {meta.page} з {meta.totalPages})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
            <label
              htmlFor="catalog-sort-by"
              className="shrink-0 text-[0.8125rem] font-medium text-muted-foreground"
            >
              Сортування:
            </label>
            <div className="min-w-[9.5rem] flex-1 sm:w-44">
              <Select
                id="catalog-sort-by"
                value={sortBy ?? ""}
                onChange={(e) => {
                  const val = e.target.value as CatalogSortField | "";
                  onSortChange(val === "" ? undefined : val, sortOrder);
                }}
                className="min-h-[2.125rem] text-[0.8125rem]"
              >
                <option value="">За релевантністю</option>
                {sortOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {sortBy && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                onSortChange(sortBy, sortOrder === "asc" ? "desc" : "asc")
              }
              title={
                sortOrder === "asc" ? "За зростанням" : "За спаданням"
              }
              className="cursor-pointer"
            >
              {sortOrder === "asc" ? (
                <ArrowUpAZ className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ArrowDownAZ className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{sortOrder === "asc" ? "А–Я" : "Я–А"}</span>
            </Button>
          )}

          {isStaff && items.length > 0 && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onSelectAllOnPage(items.map((i) => i.recno2))}
              className="cursor-pointer"
            >
              <CheckSquare className="h-4 w-4" aria-hidden="true" />
              <span>Вибрати всі на сторінці</span>
            </Button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className={`${styles.cardSurface} text-center`}>
          <p className="m-0 text-[1rem] font-semibold text-foreground">
            За вашим запитом нічого не знайдено.
          </p>
          <p className="mt-1.5 text-[0.875rem] text-muted-foreground">
            Спробуйте спростити запит або скористайтеся символом усікання{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono">*</code>{" "}
            відповідно до правил пошуку нижче.
          </p>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-3">
          {items.map((item, idx) => {
            const checked = isSelected(item.recno2);
            const checkboxId = `catalog-select-${item.recno2}`;

            return (
              <article key={item.recno2} className={styles.resultCard}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-center justify-between gap-2 sm:w-20 sm:shrink-0 sm:flex-col sm:items-start">
                    <label
                      htmlFor={checkboxId}
                      className="inline-flex cursor-pointer items-center gap-2 text-[0.8125rem] font-semibold text-muted-foreground"
                    >
                      <Checkbox
                        id={checkboxId}
                        checked={checked}
                        onChange={() => onToggleSelect(item.recno2)}
                      />
                      <span>#{startIndex + idx + 1}</span>
                    </label>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onOpenDetail(item.recno2)}
                      className="cursor-pointer sm:mt-1 sm:w-full"
                      aria-label={`Детальна картка запису ${item.heading}`}
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="sm:hidden">Картка</span>
                    </Button>
                  </div>

                  {item.coverDataUrl && (
                    <Image
                      src={item.coverDataUrl}
                      alt={`Обкладинка: ${item.heading}`}
                      width={72}
                      height={96}
                      unoptimized
                      className="h-24 w-18 shrink-0 rounded-[var(--radius)] border border-border object-cover"
                    />
                  )}

                  <div className="min-w-0 flex-1">
                    {(item.pressMarksTop || item.pressMarksRest) && (
                      <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[0.75rem]">
                        {item.pressMarksTop && (
                          <Badge variant="secondary">{item.pressMarksTop}</Badge>
                        )}
                        {item.pressMarksRest && (
                          <span className="font-mono text-muted-foreground break-words">
                            {item.pressMarksRest}
                          </span>
                        )}
                      </div>
                    )}

                    {item.author && (
                      <div className="mb-0.5 text-[0.9375rem] font-bold text-foreground break-words">
                        {item.author}
                      </div>
                    )}

                    <div className="text-[0.9375rem] leading-[1.55] text-foreground break-words">
                      {item.description || item.heading}
                    </div>

                    {renderElectronicLinks(item)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {meta.totalPages > 1 && (
        <Pagination
          currentPage={meta.page}
          totalPages={meta.totalPages}
          onPageChange={onPageChange}
          scrollTarget="#catalog-results"
        />
      )}
    </section>
  );
}
