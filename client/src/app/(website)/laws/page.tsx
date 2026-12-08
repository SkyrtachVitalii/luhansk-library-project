import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { librarianSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Законодавство',
  description:
    'У цьому розділі розміщені законодавчі та інструктивні документи, що стосуються діяльності бібліотек України.',
};

export default function LawsPage() {
  return (
    <ContentPage
      category="laws"
      menu={librarianSidebarMenu}
      emptyMessage="Добірка нормативних документів готується до публікації."
    />
  );
}
