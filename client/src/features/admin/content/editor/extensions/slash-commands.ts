import type { Editor } from '@tiptap/core';

export type SlashCommandGroup = 'text' | 'media' | 'blocks' | 'ai';

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  group: SlashCommandGroup;
  keywords: string[];
  action: (editor: Editor) => void;
}

export interface SlashCommandRegistryOptions {
  /** Точка розширення під майбутній AI-асистент (v1.2+) */
  extraCommands?: SlashCommandItem[];
  onRequestImageUpload?: () => void;
  onRequestYoutube?: () => void;
  onRequestTable?: () => void;
}

export function buildSlashCommands(
  options: SlashCommandRegistryOptions = {},
): SlashCommandItem[] {
  const base: SlashCommandItem[] = [
    {
      id: 'h2',
      label: 'Заголовок H2',
      description: 'Великий заголовок розділу',
      group: 'text',
      keywords: ['h2', 'heading', 'заголовок'],
      action: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      id: 'h3',
      label: 'Підзаголовок H3',
      description: 'Середній заголовок підрозділу',
      group: 'text',
      keywords: ['h3', 'heading', 'підзаголовок'],
      action: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      id: 'bulletList',
      label: 'Маркований список',
      description: 'Список із крапками',
      group: 'text',
      keywords: ['list', 'ul', 'список'],
      action: (editor) => editor.chain().focus().toggleBulletList().run(),
    },
    {
      id: 'orderedList',
      label: 'Нумерований список',
      description: 'Список із цифрами',
      group: 'text',
      keywords: ['ordered', 'ol', 'нумерований'],
      action: (editor) => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      id: 'taskList',
      label: 'Чек-лист',
      description: 'Список із прапорцями',
      group: 'text',
      keywords: ['todo', 'task', 'чек-лист'],
      action: (editor) => editor.chain().focus().toggleTaskList().run(),
    },
    {
      id: 'blockquote',
      label: 'Цитата',
      description: 'Виділена цитата або епіграф',
      group: 'text',
      keywords: ['quote', 'blockquote', 'цитата'],
      action: (editor) => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      id: 'table',
      label: 'Таблиця 3×3',
      description: 'Вставити адаптивну таблицю',
      group: 'blocks',
      keywords: ['table', 'таблиця'],
      action: (editor) => {
        if (options.onRequestTable) {
          options.onRequestTable();
          return;
        }
        editor
          .chain()
          .focus()
          .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
          .run();
      },
    },
    {
      id: 'image',
      label: 'Зображення',
      description: 'Завантажити фото або вставити URL',
      group: 'media',
      keywords: ['image', 'img', 'фото', 'зображення'],
      action: () => options.onRequestImageUpload?.(),
    },
    {
      id: 'inlineSlider',
      label: 'Слайдер зображень (Swiper)',
      description: 'Карусель фото всередині статті',
      group: 'media',
      keywords: ['slider', 'carousel', 'swiper', 'слайдер', 'галерея'],
      action: (editor) =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'inlineSlider',
            attrs: {
              slides: [],
              effect: 'slide',
              autoplay: false,
              autoplayDelayMs: 4000,
              animation: 'none',
            },
          })
          .run(),
    },
    {
      id: 'youtube',
      label: 'YouTube відео',
      description: 'Вбудувати відеоролик YouTube',
      group: 'media',
      keywords: ['youtube', 'video', 'відео', 'ютуб'],
      action: () => options.onRequestYoutube?.(),
    },
    {
      id: 'linkPreview',
      label: 'Картка посилання',
      description: 'Посилання з прев’ю заголовка, опису та фото',
      group: 'blocks',
      keywords: ['link', 'preview', 'card', 'посилання', 'картка'],
      action: (editor) =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'linkPreview',
            attrs: {
              url: '',
              title: '',
              description: '',
              image: '',
              siteName: '',
              animation: 'none',
            },
          })
          .run(),
    },
    {
      id: 'callout',
      label: 'Інфо-блок (Callout)',
      description: 'Акцентний блок для важливої інформації чи поради',
      group: 'blocks',
      keywords: ['callout', 'info', 'alert', 'блок', 'порада'],
      action: (editor) =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'callout',
            attrs: { variant: 'info', animation: 'none' },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Важлива інформація...' }],
              },
            ],
          })
          .run(),
    },
    {
      id: 'accordion',
      label: 'Розгортаний блок (Акордеон)',
      description: 'Секція, яка розкривається по кліку',
      group: 'blocks',
      keywords: ['accordion', 'collapse', 'faq', 'акордеон'],
      action: (editor) =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'accordion',
            attrs: { title: 'Розгорнути детальніше', animation: 'none' },
            content: [
              {
                type: 'paragraph',
                content: [{ type: 'text', text: 'Вміст секції...' }],
              },
            ],
          })
          .run(),
    },
    {
      id: 'ctaButton',
      label: 'Кнопка дії (CTA)',
      description: 'Стилізована кнопка-посилання',
      group: 'blocks',
      keywords: ['button', 'cta', 'кнопка'],
      action: (editor) =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'ctaButton',
            attrs: {
              label: 'Дізнатися більше',
              href: 'https://',
              variant: 'primary',
              align: 'left',
              openInNewTab: true,
              animation: 'none',
            },
          })
          .run(),
    },
    {
      id: 'documentCard',
      label: 'PDF / Документ',
      description: 'Картка файлу для перегляду або завантаження',
      group: 'blocks',
      keywords: ['pdf', 'doc', 'file', 'документ', 'файл'],
      action: (editor) =>
        editor
          .chain()
          .focus()
          .insertContent({
            type: 'documentCard',
            attrs: {
              url: '',
              title: 'Назва документа',
              description: '',
              fileLabel: 'PDF',
              animation: 'none',
            },
          })
          .run(),
    },
  ];

  return options.extraCommands ? [...base, ...options.extraCommands] : base;
}
