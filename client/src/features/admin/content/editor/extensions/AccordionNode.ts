import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import AccordionNodeView from '../nodes/AccordionNodeView';
import { shouldStopNodeViewEvent } from './node-view-helpers';

export const AccordionNode = Node.create({
  name: 'accordion',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      title: { default: 'Розгорнути детальніше' },
      animation: { default: 'none' },
    };
  },

  parseHTML() {
    return [{ tag: 'details[data-type="accordion"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'details',
      mergeAttributes(HTMLAttributes, { 'data-type': 'accordion' }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(AccordionNodeView, {
      stopEvent: ({ event }) => shouldStopNodeViewEvent(event),
    });
  },
});
