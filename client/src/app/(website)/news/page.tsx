import type { Metadata } from 'next';
import PostsListPage from '@/components/PostsListPage/PostsListPage';

export const metadata: Metadata = {
  title: 'Новини',
  description:
    'Останні новини, події та анонси Луганської обласної універсальної наукової бібліотеки.',
};

export default function NewsPage(props: PageProps<'/news'>) {
  return (
    <PostsListPage
      category="news"
      baseUrl="/news"
      searchParams={props.searchParams}
      emptyMessage="Новин поки немає."
    />
  );
}
