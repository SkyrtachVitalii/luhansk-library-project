import { notFound, redirect } from "next/navigation";
import { getSession } from "@/api/auth.server";
import { getAdminPostById } from "@/features/admin/content/api/posts.server";
import PostEditorWorkspace from "@/features/admin/content/components/PostEditorWorkspace";

interface EditPostPageProps {
  params: Promise<{ id: string }>;
}

export default async function AdminEditPostPage({
  params,
}: Readonly<EditPostPageProps>) {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role === "user") redirect("/e-catalog");

  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  const post = await getAdminPostById(numericId);
  if (!post) {
    notFound();
  }

  return <PostEditorWorkspace mode="edit" initialPost={post} />;
}
