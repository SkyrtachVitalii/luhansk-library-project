"use client";

import React, { useEffect, useState } from "react";
import { Download, ExternalLink, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogDescription,
  DialogPopup,
  DialogTitle,
} from "@/components/ui/dialog";
import { catalogApi } from "../api/catalog";
import type { CatalogRecordDetail } from "../types/catalog.types";
import styles from "./CatalogWorkspace.module.scss";

export interface CatalogRecordModalProps {
  recno2: number | null;
  isAuthenticated: boolean;
  onClose: () => void;
  onRequireLogin: () => void;
}

function formatDateUk(isoDate: string | null): string {
  if (!isoDate) return "";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("uk-UA");
}

export default function CatalogRecordModal({
  recno2,
  isAuthenticated,
  onClose,
  onRequireLogin,
}: Readonly<CatalogRecordModalProps>) {
  const [detail, setDetail] = useState<CatalogRecordDetail | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (recno2 === null) {
      return;
    }

    const controller = new AbortController();
    const frame = requestAnimationFrame(() => {
      setIsLoading(true);
      setError(null);
      setDetail(null);
    });

    catalogApi
      .getRecordById(recno2, controller.signal)
      .then((data) => {
        setDetail(data);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(
          err instanceof Error
            ? err.message
            : "Не вдалося завантажити картку видання.",
        );
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => {
      cancelAnimationFrame(frame);
      controller.abort();
    };
  }, [recno2]);

  return (
    <Dialog open={recno2 !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogPopup className="p-4 sm:p-6">
        <DialogTitle>Детальна картка видання</DialogTitle>
        <DialogDescription className="mt-1">
          {recno2 !== null ? `Запис № ${recno2}` : ""}
        </DialogDescription>

        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {isLoading && (
            <p className="py-6 text-center text-[0.9375rem] text-muted-foreground">
              Завантаження бібліографічної картки...
            </p>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-[var(--radius)] border border-[var(--btn-danger-text)]/30 bg-[var(--btn-danger-bg)] p-3 text-[0.875rem] text-[var(--btn-danger-text)]"
            >
              {error}
            </div>
          )}

          {detail && (
            <div className="flex flex-col gap-4">
              <div className="rounded-[var(--radius)] border border-border bg-muted/40 p-3.5">
                {(detail.pressMarksTop || detail.pressMarksRest) && (
                  <div className="mb-2 flex flex-wrap items-center gap-2 text-[0.8125rem]">
                    {detail.pressMarksTop && (
                      <Badge variant="secondary">{detail.pressMarksTop}</Badge>
                    )}
                    {detail.pressMarksRest && (
                      <span className="font-mono text-muted-foreground">
                        {detail.pressMarksRest}
                      </span>
                    )}
                  </div>
                )}

                {detail.author && (
                  <p className="m-0 text-[1rem] font-bold text-foreground">
                    {detail.author}
                  </p>
                )}
                <p className="mt-1 text-[0.9375rem] leading-[1.6] text-foreground break-words">
                  {detail.description || detail.heading}
                </p>
              </div>

              {detail.electronicResources.length > 0 && (
                <div>
                  <h3 className="mb-2 text-[0.9375rem] font-semibold text-foreground">
                    Електронні версії
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {detail.electronicResources.map((res, idx) => {
                      if (res.type === "url" && res.url) {
                        return (
                          <a
                            key={`${res.recno}-${idx}`}
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-[var(--radius)] border border-border bg-secondary px-3 py-1.5 text-[0.875rem] font-medium text-foreground no-underline hover:bg-muted break-all"
                          >
                            <ExternalLink className="h-4 w-4 shrink-0" />
                            <span>{res.label}</span>
                          </a>
                        );
                      }

                      if (res.type === "file") {
                        return isAuthenticated ? (
                          <a
                            key={`${res.recno}-${idx}`}
                            href={catalogApi.getFileDownloadUrl(res.recno)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-[var(--radius)] border border-primary/30 bg-primary/10 px-3 py-1.5 text-[0.875rem] font-medium text-primary no-underline hover:bg-primary/20"
                          >
                            <Download className="h-4 w-4 shrink-0" />
                            <span>{res.label}</span>
                          </a>
                        ) : (
                          <Button
                            key={`${res.recno}-${idx}`}
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              onClose();
                              onRequireLogin();
                            }}
                            className="cursor-pointer"
                          >
                            <Lock className="h-4 w-4 shrink-0" />
                            <span>{res.label} (Увійдіть для завантаження)</span>
                          </Button>
                        );
                      }
                      return null;
                    })}
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-[0.9375rem] font-semibold text-foreground">
                  Примірники та наявність у фондах
                </h3>

                {detail.holdings.length === 0 ? (
                  <p className="text-[0.875rem] text-muted-foreground">
                    Дані про фізичні примірники відсутні (електронний або аналітичний запис).
                  </p>
                ) : (
                  <div className={styles.holdingsTableWrap}>
                    <table>
                      <thead>
                        <tr>
                          <th scope="col">Інвентарний №</th>
                          <th scope="col">Місце зберігання</th>
                          <th scope="col">Наявність</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.holdings.map((h, i) => {
                          const siglaSuffix = h.sigla
                            ? ` (${h.sigla}${h.movingSigla && h.movingSigla !== h.sigla ? ` → ${h.movingSigla}` : ""})`
                            : h.movingSigla
                              ? ` → ${h.movingSigla}`
                              : "";
                          return (
                            <tr key={`${h.invnum}-${i}`}>
                              <td className="font-mono">
                                {h.invnum || "—"}
                                {h.count > 1 ? ` (${h.count})` : ""}
                              </td>
                              <td>
                                {h.department}
                                {siglaSuffix}
                              </td>
                              <td>
                                {h.onShelf ? (
                                  <Badge variant="info">На полиці</Badge>
                                ) : (
                                  <Badge variant="outline">
                                    Повернення: {formatDateUk(h.dueDate)}
                                  </Badge>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogPopup>
    </Dialog>
  );
}
