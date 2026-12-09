import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import CtaButtonNodeView from '../nodes/CtaButtonNodeView';
import { shouldStopNodeViewEvent } from './node-view-helpers';

export const CtaButtonNode = Node.create({
  name: 'ctaButton',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      label: { default: 'Дізнатися більше' },
      href: { default: 'https://' },
      variant: { default: 'primary' },
      align: { default: 'left' },
      openInNewTab: { default: true },
      animation: { default: 'none' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="cta-button"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-type': 'cta-button' }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CtaButtonNodeView, {
      ignoreMutation: () => true,
      stopEvent: ({ event }) => shouldStopNodeViewEvent(event),
    });
  },
});
