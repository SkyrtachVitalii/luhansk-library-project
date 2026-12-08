import { TiptapDoc, TiptapNode } from '@/types';

export const EMPTY_TIPTAP_DOC: TiptapDoc = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

export function extractPlainTextFromTiptap(
  doc: TiptapDoc | null | undefined,
  maxLength = 280,
): string {
  if (!doc || !Array.isArray(doc.content)) return '';

  const chunks: string[] = [];

  const collect = (node: TiptapNode): void => {
    if (typeof node.text === 'string' && node.text.trim()) {
      chunks.push(node.text.trim());
    }
    if (Array.isArray(node.content)) {
      for (const child of node.content) {
        collect(child);
      }
    }
  };

  for (const node of doc.content) {
    collect(node);
  }

  const fullText = chunks.join(' ').replace(/\s+/g, ' ').trim();
  if (fullText.length <= maxLength) return fullText;
  return `${fullText.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}
