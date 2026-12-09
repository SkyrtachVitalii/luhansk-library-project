import type { Metadata } from "next";
import AsideMenu from "@/components/AsideMenu/AsideMenu";
import { eCatalogSidebarMenu } from "@/config/menus";

export const metadata: Metadata = {
  title: {
    default: "Електронний каталог | ЛОУНБ",
    template: "%s | Електронний каталог ЛОУНБ",
  },
  description:
    "Електронний каталог видань та ресурсів Луганської обласної універсальної наукової бібліотеки.",
};

export default function ECatalogLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="py-4 sm:py-6">
      <div className="layout-grid">
        <AsideMenu items={eCatalogSidebarMenu} />
        <div className="layout-content min-w-0">{children}</div>
      </div>
    </div>
  );
}
