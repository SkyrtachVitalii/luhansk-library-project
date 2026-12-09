import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import DocumentCardNodeView from '../nodes/DocumentCardNodeView';
import { shouldStopNodeViewEvent } from './node-view-helpers';

export const DocumentCardNode = Node.create({
  name: 'documentCard',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      url: { default: '' },
      title: { default: 'Документ' },
      description: { default: '' },
      fileLabel: { default: 'PDF' },
      animation: { default: 'none' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="document-card"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-type': 'document-card' }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(DocumentCardNodeView, {
      ignoreMutation: () => true,
      stopEvent: ({ event }) => shouldStopNodeViewEvent(event),
    });
  },
});
