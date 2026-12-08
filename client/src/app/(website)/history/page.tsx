import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { aboutSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Історія',
  description:
    'Історія Луганської обласної універсальної наукової бібліотеки: від заснування до сьогодення.',
};

export default function HistoryPage() {
  return (
    <ContentPage
      category="history"
      menu={aboutSidebarMenu}
      emptyMessage="Матеріали з історії бібліотеки готуються до публікації."
    />
  );
}
