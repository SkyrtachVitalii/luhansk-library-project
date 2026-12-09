import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import LinkPreviewNodeView from '../nodes/LinkPreviewNodeView';
import { shouldStopNodeViewEvent } from './node-view-helpers';

export const LinkPreviewNode = Node.create({
  name: 'linkPreview',
  group: 'block',
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      url: { default: '' },
      title: { default: '' },
      description: { default: '' },
      image: { default: '' },
      siteName: { default: '' },
      animation: { default: 'none' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-type="link-preview"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-type': 'link-preview' }),
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(LinkPreviewNodeView, {
      ignoreMutation: () => true,
      stopEvent: ({ event }) => shouldStopNodeViewEvent(event),
    });
  },
});
