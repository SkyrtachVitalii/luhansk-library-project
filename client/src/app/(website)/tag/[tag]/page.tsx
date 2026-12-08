import type { Metadata } from "next";
import PostList from "@/components/PostList/PostList";
import Pagination from "@/components/Pagination/Pagination";
import Sidebar from "@/components/Sidebar/Sidebar";
import { postsServerApi } from "@/api/posts.server";
import styles from "@/components/PostsListPage/PostsListPage.module.scss";

const POSTS_PER_PAGE = 20;

type RawSearchParams = Record<string, string | string[] | undefined>;

interface TagPageProps {
  params: Promise<{ tag: string }>;
  searchParams: Promise<RawSearchParams>;
}

const parsePage = (raw: string | string[] | undefined): number => {
  const value = Number(Array.isArray(raw) ? raw[0] : raw);
  return Number.isInteger(value) && value > 0 ? value : 1;
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tag: string }>;
}): Promise<Metadata> {
  const { tag } = await params;
  const decodedTag = decodeURIComponent(tag);

  return {
    title: `Матеріали за тегом #${decodedTag}`,
    description: `Публікації Луганської обласної універсальної наукової бібліотеки з тегом #${decodedTag}.`,
  };
}

export default async function TagPostsPage({
  params,
  searchParams,
}: Readonly<TagPageProps>) {
  const { tag } = await params;
  const decodedTag = decodeURIComponent(tag);
  const currentPage = parsePage((await searchParams).page);

  const { data: posts, numberOfPages, totalPosts } =
    await postsServerApi.getByTag(decodedTag, currentPage, POSTS_PER_PAGE);

  return (
    <div id="posts-list-top" className={`container ${styles.pageContainer}`}>
      <div className={styles.layoutGrid}>
        <div className={styles.contentColumn}>
          <div className="mb-6 pb-3 border-b border-[var(--border)]">
            <h1 className="text-2xl font-bold text-[var(--foreground)]">
              Публікації за тегом: #{decodedTag}
            </h1>
            <p className="text-sm text-[var(--muted-foreground)] mt-1">
              Знайдено матеріалів: {totalPosts}
            </p>
          </div>

          {posts.length > 0 ? (
            <>
              <PostList posts={posts} />
              <Pagination
                currentPage={currentPage}
                totalPages={numberOfPages}
                baseUrl={`/tag/${encodeURIComponent(decodedTag)}`}
                scrollTarget="#posts-list-top"
              />
            </>
          ) : (
            <p className="text-center py-10 text-[var(--muted-foreground)]">
              За тегом #{decodedTag} публікацій поки не знайдено.
            </p>
          )}
        </div>

        <aside className={styles.sidebarColumn}>
          <Sidebar />
        </aside>
      </div>
    </div>
  );
}
