"use client";

import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "luhansk-catalog-selected-ids";
const MAX_SELECTED_RECORDS = 100;

function readStoredIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is number => typeof id === "number" && Number.isInteger(id) && id > 0)
      .slice(0, MAX_SELECTED_RECORDS);
  } catch {
    return [];
  }
}

function persistIds(ids: number[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore quota errors
  }
}

export function useSelectedRecords() {
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setSelectedIds(readStoredIds());
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  const toggle = useCallback((recno2: number) => {
    setSelectedIds((prev) => {
      const next = prev.includes(recno2)
        ? prev.filter((id) => id !== recno2)
        : [recno2, ...prev].slice(0, MAX_SELECTED_RECORDS);
      persistIds(next);
      return next;
    });
  }, []);

  const addMany = useCallback((ids: number[]) => {
    setSelectedIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids])).slice(
        0,
        MAX_SELECTED_RECORDS,
      );
      persistIds(merged);
      return merged;
    });
  }, []);

  const remove = useCallback((recno2: number) => {
    setSelectedIds((prev) => {
      const next = prev.filter((id) => id !== recno2);
      persistIds(next);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setSelectedIds([]);
    persistIds([]);
  }, []);

  const isSelected = useCallback(
    (recno2: number) => selectedIds.includes(recno2),
    [selectedIds],
  );

  return {
    selectedIds,
    count: selectedIds.length,
    toggle,
    addMany,
    remove,
    clear,
    isSelected,
  };
}
