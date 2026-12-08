import { redirect } from "next/navigation";
import { getSession } from "@/api/auth.server";
import { getAdminPosts } from "@/features/admin/content/api/posts.server";
import AdminAllPosts from "@/features/admin/content/components/AdminAllPosts";
import {
  ADMIN_POST_STATUS_FILTER,
  type AdminPostStatusFilter,
  isAdminPostStatusFilter,
} from "@/types";

type RawSearchParams = Record<string, string | string[] | undefined>;

const firstParam = (raw: string | string[] | undefined): string =>
  Array.isArray(raw) ? (raw[0] ?? "") : (raw ?? "");

const parsePage = (raw: string): number => {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : 1;
};

export default async function AdminAllPostsPage(props: {
  searchParams: Promise<RawSearchParams>;
}) {
  const session = await getSession();
  if (!session) redirect("/");
  if (session.role === "user") redirect("/e-catalog");

  const resolvedParams = await props.searchParams;
  const page = parsePage(firstParam(resolvedParams.page));
  const search = firstParam(resolvedParams.search);
  const category = firstParam(resolvedParams.category);
  const rawStatus =
    firstParam(resolvedParams.status) || ADMIN_POST_STATUS_FILTER.all;
  const lang = firstParam(resolvedParams.lang);

  const status: AdminPostStatusFilter = isAdminPostStatusFilter(rawStatus)
    ? rawStatus
    : ADMIN_POST_STATUS_FILTER.all;

  const result = await getAdminPosts({
    page,
    limit: 20,
    search: search || undefined,
    category: category || undefined,
    status,
    lang: lang || undefined,
  });

  return (
    <AdminAllPosts
      initialPosts={result.data}
      currentPage={result.currentPage}
      totalPages={result.numberOfPages}
      totalPosts={result.totalPosts}
      initialFilters={{
        search,
        category,
        status,
        lang,
      }}
    />
  );
}
