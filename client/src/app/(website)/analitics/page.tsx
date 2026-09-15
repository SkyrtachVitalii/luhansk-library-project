import type { Metadata } from 'next';
import PostsListPage from '@/components/PostsListPage/PostsListPage';

export const metadata: Metadata = {
  title: 'Аналітичні матеріали',
  description:
    'Ознайомтесь з аналітичними матеріалами бібліотеки з моменту заснування: огляди, дослідження та статистика роботи бібліотек Луганської області.',
};

export default function AnaliticsPage(props: PageProps<'/analitics'>) {
  return (
    <PostsListPage
      category="analitics"
      baseUrl="/analitics"
      searchParams={props.searchParams}
      emptyMessage="Аналітичних матеріалів поки немає."
    />
  );
}
