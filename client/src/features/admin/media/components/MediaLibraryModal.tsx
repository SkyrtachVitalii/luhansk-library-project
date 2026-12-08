"use client";

import React, { useEffect, useState } from "react";
import type { IMediaAsset, MediaFilterType } from "@/types";
import MediaLibraryPanel from "./MediaLibraryPanel";
import styles from "./MediaLibraryModal.module.scss";

interface MediaLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectionMode: "single" | "multiple";
  defaultType?: MediaFilterType;
  isAdmin?: boolean;
  onSelect: (assets: IMediaAsset[]) => void;
}

export default function MediaLibraryModal({
  isOpen,
  onClose,
  selectionMode,
  defaultType = "all",
  isAdmin,
  onSelect,
}: MediaLibraryModalProps) {
  const [detectedIsAdmin, setDetectedIsAdmin] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || isAdmin !== undefined || typeof fetch !== "function") {
      return;
    }

    let active = true;
    const detectRole = async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (!res.ok) return;
        const data = (await res.json()) as { user?: { role?: string } | null };
        if (active) {
          setDetectedIsAdmin(data.user?.role === "admin");
        }
      } catch {
        // Ігноруємо мережеві помилки при перевірці ролі
      }
    };

    void detectRole();
    return () => {
      active = false;
    };
  }, [isOpen, isAdmin]);

  if (!isOpen) return null;

  const resolvedIsAdmin = isAdmin ?? detectedIsAdmin;

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-label="Медіатека"
      onClick={onClose}
    >
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <MediaLibraryPanel
          isAdmin={resolvedIsAdmin}
          selectionMode={selectionMode}
          defaultType={defaultType}
          onCancelSelection={onClose}
          onCloseModal={onClose}
          onConfirmSelection={(assets) => {
            onSelect(assets);
            onClose();
          }}
        />
      </div>
    </div>
  );
}
