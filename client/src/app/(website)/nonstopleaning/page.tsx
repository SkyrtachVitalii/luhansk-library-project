import type { Metadata } from 'next';
import PostsListPage from '@/components/PostsListPage/PostsListPage';

export const metadata: Metadata = {
  title: 'Безперервна освіта',
  description:
    'Безперервна освіта бібліотечних працівників Луганщини: семінари, вебінари, тренінги та навчальні матеріали.',
};

export default function NonStopLearningPage(
  props: PageProps<'/nonstopleaning'>,
) {
  return (
    <PostsListPage
      category="nonstopleaning"
      baseUrl="/nonstopleaning"
      searchParams={props.searchParams}
      emptyMessage="Матеріалів з безперервної освіти поки немає."
    />
  );
}
