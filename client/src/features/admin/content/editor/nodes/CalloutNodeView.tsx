"use client";

import React from "react";
import {
  NodeViewContent,
  NodeViewWrapper,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { Info, Trash2 } from "lucide-react";
import type { CalloutVariant } from "@/types";
import styles from "./EditorNodes.module.scss";

export default function CalloutNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: ReactNodeViewProps) {
  const variant = (node.attrs.variant as CalloutVariant) || "info";

  return (
    <NodeViewWrapper
      className={`${styles.nodeBox} ${selected ? styles.nodeSelected : ""}`}
    >
      <div className={styles.nodeHeader} contentEditable={false}>
        <span className={styles.nodeTitleGroup}>
          <Info size={16} /> Інфо-блок (Callout)
        </span>
        <div className={styles.nodeActions}>
          <select
            className={styles.select}
            value={variant}
            onChange={(e) =>
              updateAttributes({ variant: e.target.value as CalloutVariant })
            }
            onMouseDown={(e) => e.stopPropagation()}
            aria-label="Стиль інфо-блоку"
          >
            <option value="info">Інформація</option>
            <option value="tip">Порада</option>
            <option value="warning">Увага</option>
            <option value="important">Важливо</option>
          </select>
          <button
            type="button"
            className={`${styles.iconBtn} ${styles.dangerBtn}`}
            onClick={deleteNode}
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <div className={styles.calloutInner}>
        <NodeViewContent />
      </div>
    </NodeViewWrapper>
  );
}
