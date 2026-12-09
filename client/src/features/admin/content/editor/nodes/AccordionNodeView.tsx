"use client";

import React from "react";
import {
  NodeViewContent,
  NodeViewWrapper,
  type ReactNodeViewProps,
} from "@tiptap/react";
import { ChevronDown, Trash2 } from "lucide-react";
import styles from "./EditorNodes.module.scss";

export default function AccordionNodeView({
  node,
  updateAttributes,
  deleteNode,
  selected,
}: ReactNodeViewProps) {
  const title = String(node.attrs.title ?? "Розгорнути детальніше");

  return (
    <NodeViewWrapper
      className={`${styles.nodeBox} ${selected ? styles.nodeSelected : ""}`}
    >
      <div className={styles.nodeHeader} contentEditable={false}>
        <span className={styles.nodeTitleGroup}>
          <ChevronDown size={16} /> Акордеон
        </span>
        <input
          type="text"
          value={title}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          onMouseDown={(e) => e.stopPropagation()}
          placeholder="Заголовок секції"
          className={`${styles.input} ${styles.compactInput}`}
        />
        <button
          type="button"
          className={`${styles.iconBtn} ${styles.dangerBtn}`}
          onClick={deleteNode}
          aria-label="Видалити акордеон"
        >
          <Trash2 size={14} />
        </button>
      </div>
      <div className={styles.accordionInner}>
        <NodeViewContent />
      </div>
    </NodeViewWrapper>
  );
}
