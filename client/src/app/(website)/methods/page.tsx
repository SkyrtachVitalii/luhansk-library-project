import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { librarianSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Методична допомога',
  description:
    'Мандрівна бібліотека як додатковий формат роботи. Мандрівними ми називаємо бібліотеки, що не прив’язані до однієї локації і готові наблизити свої послуги до потенційних клієнтів. Ці поради покликані розказати, у чому переваги мандрівних форматів та як їх застосовувати.',
};

export default function MethodsPage() {
  return (
    <ContentPage
      category="methods"
      menu={librarianSidebarMenu}
      emptyMessage="Методичні матеріали готуються до публікації."
    />
  );
}
