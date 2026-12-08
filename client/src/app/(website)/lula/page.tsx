import type { Metadata } from 'next';
import ContentPage from '@/components/ContentPage/ContentPage';
import { lulaSidebarMenu } from '@/config/menus';

export const metadata: Metadata = {
  // Повна назва не влазить у заголовок разом із суфіксом шаблону, тому вона
  // перенесена в опис, а в title лишилась та сама скорочена форма, що в меню.
  title: 'Луганське відділення УБА',
  description:
    'Загальна інформація про Луганське обласне відділення ВГО «Українська бібліотечна асоціація»: конкурси, регіональні проєкти, всеукраїнські акції, членство та контакти.',
};

export default function LulaPage() {
  return (
    <ContentPage
      category="lula"
      menu={lulaSidebarMenu}
      emptyMessage="Інформація про діяльність відділення готується до публікації."
    />
  );
}
