import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { aboutSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Тренінговий центр',
  description:
    'Регіональний тренінговий центр (РТЦ) — універсальний інформаційно-навчальний центр Good Library. Його мета — надавати безкоштовні освітні послуги за різними напрямками та пропагувати неформальну освіту серед населення Луганської області, а ще організовувати безперервну бібліотечну освіту для фахівців.',
};

export default function TrainsPage() {
  return (
    <ContentPage
      category="trains"
      menu={aboutSidebarMenu}
      emptyMessage="Матеріали Регіонального тренінгового центру скоро з'являться."
    />
  );
}
