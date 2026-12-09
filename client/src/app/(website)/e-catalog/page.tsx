import type { Metadata } from "next";
import { catalogServerApi } from "@/features/catalog/api/catalog.server";
import CatalogWorkspace from "@/features/catalog/components/CatalogWorkspace";
import { parseCatalogSearchParams } from "@/features/catalog/schemas/catalog-search.schema";

export const metadata: Metadata = {
  title: "Електронний каталог",
  description:
    "Електронний каталог видань та ресурсів Луганської обласної універсальної наукової бібліотеки.",
};

interface ECatalogPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ECatalogPage({
  searchParams,
}: Readonly<ECatalogPageProps>) {
  const [config, resolvedParams] = await Promise.all([
    catalogServerApi.getConfig(),
    searchParams,
  ]);

  const initialUrlState = parseCatalogSearchParams(
    resolvedParams,
    config.fields,
  );

  return (
    <CatalogWorkspace
      initialConfig={config}
      initialUrlState={initialUrlState}
    />
  );
}
