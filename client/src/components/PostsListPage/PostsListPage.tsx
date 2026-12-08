import PostList from '@/components/PostList/PostList';
import Pagination from '@/components/Pagination/Pagination';
import Sidebar from '@/components/Sidebar/Sidebar';
import { postsServerApi } from '@/api/posts.server';
import { DEFAULT_POST_LANG, PostCategory } from '@/types';
import styles from './PostsListPage.module.scss';

const POSTS_PER_PAGE = 20;

type RawSearchParams = Record<string, string | string[] | undefined>;

/**
 * `?page=` приходить з адресного рядка, тож може бути будь-чим: масивом,
 * від'ємним числом, текстом. Усе непридатне зводимо до першої сторінки —
 * інакше бекенд отримає NaN у skip.
 */
const parsePage = (raw: string | string[] | undefined): number => {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value > 0 ? value : 1;
};

interface PostsListPageProps {
  category: PostCategory;
  /** Базовий шлях для посилань пагінації, наприклад `/analitics`. */
  baseUrl: string;
  searchParams: Promise<RawSearchParams>;
  emptyMessage: string;
}

/**
 * Каркас сторінки-стрічки: список постів категорії, пагінація посиланнями та
 * сайдбар. Спільний для новин, «Пропонуємо», аналітики й безперервної освіти —
 * у всіх чотирьох була та сама розмітка і той самий SCSS.
 *
 * Пагінація тримається на `?page=` замість useState: сторінка залишається
 * серверною, посилання можна надіслати або проіндексувати.
 */
export default async function PostsListPage({
  category,
  baseUrl,
  searchParams,
  emptyMessage,
}: Readonly<PostsListPageProps>) {
  const currentPage = parsePage((await searchParams).page);

  const { data: posts, numberOfPages } = await postsServerApi.getList({
    category,
    lang: DEFAULT_POST_LANG,
    page: currentPage,
    limit: POSTS_PER_PAGE,
  });

  return (
    <div id="posts-list-top" className={`container ${styles.pageContainer}`}>
      <div className={styles.layoutGrid}>
        <div className={styles.contentColumn}>
          {posts.length > 0 ? (
            <>
              <PostList posts={posts} />
              <Pagination
                currentPage={currentPage}
                totalPages={numberOfPages}
                baseUrl={baseUrl}
                scrollTarget="#posts-list-top"
              />
            </>
          ) : (
            <p className="text-center py-10">{emptyMessage}</p>
          )}
        </div>

        <aside className={styles.sidebarColumn}>
          <Sidebar />
        </aside>
      </div>
    </div>
  );
}
