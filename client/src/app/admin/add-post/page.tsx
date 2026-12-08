import { redirect } from "next/navigation";
import { getSession } from "@/api/auth.server";
import PostEditorWorkspace from "@/features/admin/content/components/PostEditorWorkspace";

export default async function AdminAddPostPage() {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role === "user") redirect("/e-catalog");

  return <PostEditorWorkspace mode="create" />;
}
