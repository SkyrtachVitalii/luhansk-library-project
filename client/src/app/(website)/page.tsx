// client/src/app/(website)/page.tsx
import type { Metadata } from 'next';
import PostList from '@/components/PostList/PostList';
import Sidebar from '@/components/Sidebar/Sidebar';
import { postsServerApi } from '@/api/posts.server';
import styles from './page.module.scss';

const LATEST_POSTS_LIMIT = 7;

export const metadata: Metadata = {
  description:
    'Офіційний сайт Луганської обласної універсальної наукової бібліотеки: новини, електронний каталог, послуги для читачів та ресурси для бібліотекарів.',
};

export default async function Home() {
  const posts = await postsServerApi.getLatest(LATEST_POSTS_LIMIT);

  return (
    <div className={styles.homeGrid}>
      {/* Ліва частина: Новини */}
      <div className={styles.mainColumn}>
        <PostList posts={posts} />
      </div>

      {/* Права частина: Сайдбар (Віджети) */}
      <aside className={styles.sidebarColumn}>
        <Sidebar />
      </aside>
    </div>
  );
}
