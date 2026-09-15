import { cookies } from "next/headers";
import { usersServerApi } from "@/api/users.server";
import AdminAllUsers from "@/components/AdminAllUsers/AdminAllUsers";
import { tableUserData } from "@/types";

export default async function AllUsersPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value || "";

  let users: tableUserData[] = [];
  if (token) {
    try {
      const userDocuments = await usersServerApi.getAllUsers(token);
      users = userDocuments.map((user) => ({
        id: user.id,
        email: user.email,
        name: `${user.lastName} ${user.firstName}`.trim() || user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      }));
    } catch (error) {
      console.error("Error fetching users:", error);
    }
  }

  return (
    <AdminAllUsers 
      users={users} 
      isSuperAdmin={true} 
    />
  );
}