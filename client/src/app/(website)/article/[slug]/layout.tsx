import { Metadata } from "next";
import { postsServerApi } from "@/api/posts.server";

type Props = {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);
  const post = await postsServerApi.getPost(decodedSlug);
  const siteUrl = process.env.PUBLIC_SITE_URL || "http://localhost:3000";

  if (!post) {
    return { title: "Запис не знайдено" };
  }

  const rawDescription =
    post.shortDescription?.trim() || post.content || "";
  const cleanDescription = rawDescription
    ? `${rawDescription.replace(/<[^>]*>?/gm, "").slice(0, 150)}...`
    : "Публікація Луганської обласної універсальної наукової бібліотеки";

  const cover = post.coverConfig;
  const coverImage =
    cover?.mode === "slider"
      ? cover.slides?.[0]?.url
      : cover?.mode === "image"
        ? cover.imageUrl
        : undefined;
  const postImage = coverImage || post.imageUrl || "/logo.png";

  return {
    title: post.title,
    description: cleanDescription,
    metadataBase: new URL(siteUrl),
    keywords: ["бібліотека", "новини", "архів", ...(post.tags || [])],
    openGraph: {
      title: post.title,
      description: cleanDescription,
      url: `/article/${decodedSlug}`,
      siteName: "Луганська обласна універсальна наукова бібліотека",
      images: [
        {
          url: postImage,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
      locale: "uk_UA",
      type: "article",
      publishedTime: post.publishedAt || post.createdAt,
    },
    alternates: {
      canonical: `/article/${decodedSlug}`,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
      },
    },
  };
}

export default function NewsLayout({ children }: Props) {
  return <div className="layout-content content-body">{children}</div>;
}
