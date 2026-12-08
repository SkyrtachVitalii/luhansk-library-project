import { Extension } from '@tiptap/core';
import type { BlockAnimationPreset } from '@/types';

const ANIMATED_NODE_TYPES = [
  'paragraph',
  'heading',
  'blockquote',
  'image',
  'youtube',
  'inlineSlider',
  'linkPreview',
  'callout',
  'accordion',
  'ctaButton',
  'documentCard',
];

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    blockAnimation: {
      setBlockAnimation: (animation: BlockAnimationPreset) => ReturnType;
    };
  }
}

export const BlockAnimation = Extension.create({
  name: 'blockAnimation',

  addGlobalAttributes() {
    return [
      {
        types: ANIMATED_NODE_TYPES,
        attributes: {
          animation: {
            default: 'none',
            parseHTML: (element) =>
              (element.getAttribute('data-animation') as BlockAnimationPreset) ||
              'none',
            renderHTML: (attributes) => {
              const anim = attributes.animation as BlockAnimationPreset | undefined;
              if (!anim || anim === 'none') return {};
              return { 'data-animation': anim };
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      setBlockAnimation:
        (animation: BlockAnimationPreset) =>
        ({ commands }) => {
          return ANIMATED_NODE_TYPES.some((type) =>
            commands.updateAttributes(type, { animation }),
          );
        },
    };
  },
});
