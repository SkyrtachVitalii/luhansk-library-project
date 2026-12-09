import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import InlineSliderNodeView from '../nodes/InlineSliderNodeView';
import { shouldStopNodeViewEvent } from './node-view-helpers';

export const InlineSliderNode = Node.create({
  name: 'inlineSlider',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      slides: { default: [] },
      effect: { default: 'slide' },
      autoplay: { default: false },
      autoplayDelayMs: { default: 4000 },
      animation: { default: 'none' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="inline-slider"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-type': 'inline-slider' }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(InlineSliderNodeView, {
      ignoreMutation: () => true,
      stopEvent: ({ event }) => shouldStopNodeViewEvent(event),
    });
  },
});
