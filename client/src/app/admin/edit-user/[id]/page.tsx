import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/api/auth.server";
import { usersServerApi } from "@/features/admin/users/api/users.server";
import EditUserForm from "@/features/admin/users/components/EditUserForm/EditUserForm";

interface EditUserPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditUserPage({
  params,
}: Readonly<EditUserPageProps>) {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role !== "admin") redirect("/admin/all-posts");

  const { id } = await params;
  const numericId = Number(id);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) redirect("/");

  let user;
  try {
    user = await usersServerApi.getUserById(numericId, token);
  } catch {
    notFound();
  }

  if (!user) {
    notFound();
  }

  return <EditUserForm user={user} />;
}
