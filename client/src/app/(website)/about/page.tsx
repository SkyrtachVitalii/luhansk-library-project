import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { aboutSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Про бібліотеку',
  description:
    'Окрім офлайнової роботи в центрі України, частина команди втілює проєкт мандрівної бібліотеки. У гібридному форматі працюємо у Дніпрі, Києві та на Закарпатті. Згуртовуємо переселенців навколо освітніх подій та якісної інформації: курсів з української мови, тренінгів із медійної грамотності та кібербезпеки, дитячих клубів програмування, а також надійних ресурсів із правової та психологічної підтримки.',
};

export default function AboutPage() {
  return (
    <ContentPage
      category="about"
      menu={aboutSidebarMenu}
      emptyMessage="Інформація про бібліотеку готується до публікації."
    />
  );
}
