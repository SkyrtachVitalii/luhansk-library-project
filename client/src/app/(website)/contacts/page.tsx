import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { aboutSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  title: 'Контакти',
  description:
    'Контакти бібліотеки є на кожній сторінці сайту — можна писати, дзвонити, шукати нас в інтернеті або приходити в гості. Також ми на зв’язку через Telegram-бота, Instagram та Facebook. А щоб вам було зручніше зрозуміти, до кого звертатися з різних питань — знайомтеся з командою Good Library.',
};

export default function ContactsPage() {
  return (
    <ContentPage
      category="contacts"
      menu={aboutSidebarMenu}
      emptyMessage="Контактна інформація скоро з'явиться."
    />
  );
}
