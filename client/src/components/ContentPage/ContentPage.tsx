import AsideMenu from '@/components/AsideMenu/AsideMenu';
import SafeHTML from '@/components/SafeHTML/SafeHTML';
import PostContentRenderer from '@/components/PostContentRenderer/PostContentRenderer';
import { postsServerApi } from '@/api/posts.server';
import { DEFAULT_POST_LANG, MenuItem, PostCategory, PostLang } from '@/types';

interface ContentPageProps {
  category: PostCategory;
  /**
   * Бокове меню. Без нього контент займає всю ширину — так свідомо зроблено
   * на «Послугах».
   */
  menu?: MenuItem[];
  lang?: PostLang;
  /** Уточнення до заглушки, якщо запису в базі ще немає. */
  emptyMessage?: string;
}

/**
 * Каркас статичної сторінки, вміст якої лежить у базі одним постом.
 */
export default async function ContentPage({
  category,
  menu,
  lang = DEFAULT_POST_LANG,
  emptyMessage = 'Інформація готується до публікації.',
}: ContentPageProps) {
  const post = await postsServerApi.getPageContent(category, lang);

  const isModernTiptap =
    post?.contentFormat === 'tiptap_json' &&
    post.contentJson &&
    post.contentJson.type === 'doc';

  const content = (
    <div className="layout-content content-body">
      {post ? (
        isModernTiptap && post.contentJson ? (
          <PostContentRenderer doc={post.contentJson} />
        ) : (
          <SafeHTML html={post.content} />
        )
      ) : (
        <div className="py-10 text-center text-gray-500">
          <h2>Сторінка оновлюється</h2>
          <p>{emptyMessage}</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="container py-10">
      {menu ? (
        <div className="layout-grid">
          <AsideMenu items={menu} />
          {content}
        </div>
      ) : (
        content
      )}
    </div>
  );
}
