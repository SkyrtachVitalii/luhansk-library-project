import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { aboutSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Партнери',
  description:
    'Наша бібліотека завжди відкрита до співробітництва та втілення найкреативніших ідей, задумок і проєктів. Саме тому ця сторінка має досить довгий перелік однодумців, завдяки яким у нас усе виходить.',
};

export default function PartnersPage() {
  return (
    <ContentPage
      category="partners"
      menu={aboutSidebarMenu}
      emptyMessage="Перелік партнерів готується до публікації."
    />
  );
}
