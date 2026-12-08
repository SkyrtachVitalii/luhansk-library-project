import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { librarianSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Бібліотеки Луганщини',
  description:
    'Представлений довідник дозволить вам скласти уяву про мережу бібліотек регіону, знайти їх контакти та отримати коротку довідку про поточний стан роботи кожної бібліотеки.',
};

export default function LugLibsPage() {
  return (
    <ContentPage
      category="luglibs"
      menu={librarianSidebarMenu}
      emptyMessage="Інформація про бібліотеки області готується до публікації."
    />
  );
}
