import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';

export const metadata: Metadata = {
  title: 'Послуги',
  description:
    'Безоплатні та платні послуги Луганської обласної універсальної наукової бібліотеки: обслуговування читачів, довідки, копіювання, доступ до баз даних.',
};

export default function ServicesPage() {
  return (
    <ContentPage
      category="services"
      emptyMessage="Перелік послуг готується до публікації."
    />
  );
}
