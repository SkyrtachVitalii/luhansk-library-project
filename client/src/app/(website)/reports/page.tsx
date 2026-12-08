import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { aboutSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Плани та звіти',
  description:
    'Плани роботи, річні звіти та статистичні показники діяльності Луганської обласної універсальної наукової бібліотеки.',
};

export default function ReportsPage() {
  return (
    <ContentPage
      category="reports"
      menu={aboutSidebarMenu}
      emptyMessage="Плани та звіти готуються до публікації."
    />
  );
}
