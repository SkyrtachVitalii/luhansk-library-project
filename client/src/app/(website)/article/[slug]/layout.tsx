// src/app/news/[slug]/layout.tsx

import { Metadata } from "next";
import { postsServerApi } from "@/api/posts.server"; // Імпортуємо фетчер з api.ts

type Props = {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
};

// === ГЕНЕРАЦІЯ SEO ===
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await postsServerApi.getPost(slug);
  const siteUrl = process.env.PUBLIC_SITE_URL || "http://localhost:3000";
  

  if (!post) {
    return { title: "Запис не знайдено" };
  }

  const cleanDescription = post.content
    ? post.content.replace(/<[^>]*>?/gm, "").slice(0, 150) + "..."
    : "Архівний запис бібліотеки";

  // Файли з `public/` віддаються з кореня, без префікса `/public`.
  const postImage = post.imageUrl || '/logo.png';

  return {
    title: post.title,
    description: cleanDescription,
    metadataBase: new URL(siteUrl),
    keywords: ['бібліотека', 'новини', 'архів', ...post.tags || []],
    openGraph: {
      title: post.title,
      description: cleanDescription,
      url: `/article/${slug}`, // Посилання на цю конкретну сторінку
      siteName: 'Луганська обласна універсальна наукова бібліотека',
      images: [
        {
          url: postImage, 
          width:200,
          height: 200,
          alt: post.title,
        },
      ],
      locale: 'uk_UA',
      type: 'article', // Тип контенту: стаття
      publishedTime: post.createdAt, // Якщо є дата публікації
    },
    alternates: {
      canonical: `/article/${slug}`,
    },
    robots: {
      index: true, // Дозволити індексувати
      follow: true, // Дозволити переходити по посиланнях
      googleBot: {
        index: true,
        follow: true,
      },
    },
  };
}

// === ОБГОРТКА (LAYOUT) ===
export default function NewsLayout({ children }: Props) {
  // Тут ми просто створюємо контейнер для сторінки
  return <div className="layout-content content-body">{children}</div>;
}
