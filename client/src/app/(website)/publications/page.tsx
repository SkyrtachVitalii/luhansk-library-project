import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { aboutSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Видання бібліотеки',
  description:
    'Бібліографічні покажчики, збірники, бюлетені та інші видання, підготовлені Луганською обласною універсальною науковою бібліотекою.',
};

export default function PublicationsPage() {
  return (
    <ContentPage
      category="pubs"
      menu={aboutSidebarMenu}
      emptyMessage="Перелік видань готується до публікації."
    />
  );
}
