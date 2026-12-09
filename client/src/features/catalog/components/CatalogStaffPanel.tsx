"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { catalogApi } from "../api/catalog";
import type { CatalogStatusResponse } from "../types/catalog.types";

export interface CatalogStaffPanelProps {
  onCacheCleared?: () => void;
}

export default function CatalogStaffPanel({
  onCacheCleared,
}: Readonly<CatalogStaffPanelProps>) {
  const [status, setStatus] = useState<CatalogStatusResponse | null>(null);
  const [isClearing, setIsClearing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadStatus = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await catalogApi.getStatus(signal);
      setStatus(data);
    } catch {
      // Персонал бачить базовий стан без падіння сторінки
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    catalogApi
      .getStatus(controller.signal)
      .then((data) => {
        setStatus(data);
      })
      .catch(() => {
        // Персонал бачить базовий стан без падіння сторінки
      });
    return () => controller.abort();
  }, []);

  const handleClearCache = async () => {
    setIsClearing(true);
    setNotice(null);
    try {
      await catalogApi.clearCache();
      await loadStatus();
      setNotice("Кеш довідників UniLib оновлено.");
      onCacheCleared?.();
    } catch (err: unknown) {
      setNotice(
        err instanceof Error
          ? err.message
          : "Не вдалося очистити кеш каталогу.",
      );
    } finally {
      setIsClearing(false);
    }
  };

  if (!status) return null;

  return (
    <aside
      aria-label="Панель бібліотекаря UniLib"
      className="rounded-[var(--radius)] border border-border bg-card p-3 sm:p-4"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <Database className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-[0.875rem] font-semibold text-foreground">
            UniLib Firebird:
          </span>
          <Badge variant={status.connected ? "info" : "destructive"}>
            {status.connected
              ? `Підключено (${status.latencyMs ?? 0} мс)`
              : "Не підключено"}
          </Badge>

          {status.totals && (
            <span className="text-[0.8125rem] text-muted-foreground">
              Фізичних: <strong>{status.totals.physical.toLocaleString("uk-UA")}</strong> ·
              Аналітичних: <strong>{status.totals.analytical.toLocaleString("uk-UA")}</strong> ·
              Усього: <strong>{status.totals.total.toLocaleString("uk-UA")}</strong>
            </span>
          )}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isClearing}
          onClick={handleClearCache}
          className="cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isClearing ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Оновити кеш довідників</span>
        </Button>
      </div>

      {notice && (
        <p className="mt-2 text-[0.8125rem] text-muted-foreground">{notice}</p>
      )}
    </aside>
  );
}
