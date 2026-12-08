import { notFound } from "next/navigation";
import SinglePost from "@/components/SinglePost/SinglePost";
import { postsServerApi } from "@/api/posts.server";

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await postsServerApi.getPost(decodeURIComponent(slug));

  if (!post) {
    notFound();
  }

  return <SinglePost post={post} />;
}
