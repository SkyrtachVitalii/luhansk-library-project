import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { librarianSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Бібліотекарю',
  description:
    'Професійні ресурси для бібліотечних працівників Луганщини: методична допомога, законодавство, безперервна освіта та аналітика.',
};

export default function ProfcasPage() {
  return (
    <ContentPage
      category="profcas"
      menu={librarianSidebarMenu}
      emptyMessage="Матеріали для бібліотекарів готуються до публікації."
    />
  );
}
