import { redirect } from "next/navigation";
import { getSession } from "@/api/auth.server";
import MediaLibraryPanel from "@/features/admin/media/components/MediaLibraryPanel";

export default async function AdminMediaPage() {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role === "user") redirect("/e-catalog");

  return <MediaLibraryPanel isAdmin={session.role === "admin"} />;
}
