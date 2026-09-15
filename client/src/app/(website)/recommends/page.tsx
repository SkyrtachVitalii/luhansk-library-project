import type { Metadata } from 'next';
import PostsListPage from '@/components/PostsListPage/PostsListPage';

export const metadata: Metadata = {
  title: 'Пропонуємо',
  description:
    'Книжкові новинки, тематичні добірки та рекомендації читачам від Луганської обласної універсальної наукової бібліотеки.',
};

export default function RecommendsPage(props: PageProps<'/recommends'>) {
  return (
    <PostsListPage
      category="recommends"
      baseUrl="/recommends"
      searchParams={props.searchParams}
      emptyMessage='У розділі "Пропонуємо" поки немає дописів.'
    />
  );
}
