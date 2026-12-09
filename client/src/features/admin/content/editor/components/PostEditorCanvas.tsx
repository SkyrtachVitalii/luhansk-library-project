"use client";

import React, { useEffect, useMemo, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import Youtube from "@tiptap/extension-youtube";
import Placeholder from "@tiptap/extension-placeholder";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import CharacterCount from "@tiptap/extension-character-count";
import type { TiptapDoc } from "@/types";
import { BlockAnimation } from "../extensions/BlockAnimation";
import { InlineSliderNode } from "../extensions/InlineSliderNode";
import { LinkPreviewNode } from "../extensions/LinkPreviewNode";
import { CalloutNode } from "../extensions/CalloutNode";
import { AccordionNode } from "../extensions/AccordionNode";
import { CtaButtonNode } from "../extensions/CtaButtonNode";
import { DocumentCardNode } from "../extensions/DocumentCardNode";
import {
  buildSlashCommands,
  type SlashCommandItem,
} from "../extensions/slash-commands";
import EditorToolbar from "./EditorToolbar";
import styles from "./PostEditorCanvas.module.scss";

interface PostEditorCanvasProps {
  initialDoc?: TiptapDoc | null;
  initialHtml?: string | null;
  onChange: (doc: TiptapDoc) => void;
  /** Точка розширення під майбутні AI slash-команди (v1.2+) */
  extraSlashCommands?: SlashCommandItem[];
}

export default function PostEditorCanvas({
  initialDoc,
  initialHtml,
  onChange,
  extraSlashCommands,
}: PostEditorCanvasProps) {
  const [slashQuery, setSlashQuery] = useState<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        link: { openOnClick: false, autolink: true },
        underline: {},
      }),
      TextStyleKit,
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({ inline: false }),
      TableKit.configure({ table: { resizable: true } }),
      Youtube.configure({ nocookie: true }),
      Placeholder.configure({
        placeholder:
          "Почніть писати статтю або введіть `/` на початку рядка для швидкої вставки блоку...",
        showOnlyCurrent: false,
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      CharacterCount,
      BlockAnimation,
      InlineSliderNode,
      LinkPreviewNode,
      CalloutNode,
      AccordionNode,
      CtaButtonNode,
      DocumentCardNode,
    ],
    content: initialDoc ?? initialHtml ?? "",
    onUpdate: ({ editor: current }) => {
      onChange(current.getJSON() as TiptapDoc);

      const { $from } = current.state.selection;
      const lineText = $from.parent.textContent;
      if (lineText.startsWith("/")) {
        setSlashQuery(lineText.slice(1).toLowerCase());
      } else {
        setSlashQuery(null);
      }
    },
  });

  useEffect(() => {
    if (!editor || !initialHtml) return;
    if (!initialDoc) {
      onChange(editor.getJSON() as TiptapDoc);
    }
    // Run only when initialHtml is injected upon legacy conversion
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, initialHtml]);

  const slashCommands = useMemo(
    () =>
      buildSlashCommands({
        extraCommands: extraSlashCommands,
      }),
    [extraSlashCommands],
  );

  const filteredSlashCommands = useMemo(() => {
    if (slashQuery === null) return [];
    const q = slashQuery.trim();
    if (!q) return slashCommands;
    return slashCommands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.keywords.some((kw) => kw.includes(q)),
    );
  }, [slashCommands, slashQuery]);

  if (!editor) {
    return <div className={styles.skeleton}>Завантаження редактора...</div>;
  }

  const storage = editor.storage as unknown as {
    characterCount?: { characters: () => number; words: () => number };
  };
  const charCount = storage.characterCount?.characters() ?? 0;
  const wordCount = storage.characterCount?.words() ?? 0;

  const executeSlashCommand = (item: SlashCommandItem) => {
    const { $from } = editor.state.selection;
    const from = $from.start();
    const to = $from.end();
    editor.chain().focus().deleteRange({ from, to }).run();
    item.action(editor);
    setSlashQuery(null);
  };

  const handleEditorAreaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    if (!editor.state.doc.lastChild?.isTextblock) {
      editor
        .chain()
        .focus("end")
        .insertContentAt(editor.state.doc.content.size, { type: "paragraph" })
        .focus("end")
        .run();
      return;
    }
    editor.chain().focus("end").run();
  };

  return (
    <div className={styles.canvasCard}>
      <EditorToolbar editor={editor} />

      <div className={styles.editorArea} onClick={handleEditorAreaClick}>
        <EditorContent editor={editor} />
      </div>

      {slashQuery !== null && filteredSlashCommands.length > 0 ? (
        <div className={styles.slashPopover}>
          <div className={styles.slashHeader}>
            <span>Швидка вставка блоку (Slash-меню)</span>
            <button
              type="button"
              onClick={() => setSlashQuery(null)}
              className="underline cursor-pointer"
            >
              Закрити
            </button>
          </div>
          <div className={styles.slashGrid}>
            {filteredSlashCommands.map((cmd) => (
              <button
                key={cmd.id}
                type="button"
                className={styles.slashItem}
                onClick={() => executeSlashCommand(cmd)}
              >
                <strong>{cmd.label}</strong>
                <span>{cmd.description}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.footerBar}>
        <span>Підказка: введіть `/` на початку рядка для меню блоків</span>
        <span>
          Слів: {wordCount} · Символів: {charCount}
        </span>
      </div>
    </div>
  );
}
