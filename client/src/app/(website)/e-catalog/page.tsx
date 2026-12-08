import type { Metadata } from "next";
import ComingSoon from "@/components/ComingSoon/ComingSoon";

export const metadata: Metadata = {
  title: "Електронний каталог",
  description:
    "Електронний каталог видань та ресурсів Луганської обласної універсальної наукової бібліотеки.",
};

export default function ECatalogPage() {
  return (
    <ComingSoon
      title="Електронний каталог"
      description="Модуль пошуку в електронному каталозі готується до запуску. Поки ви можете переглянути новини, видання та рекомендації на сайті."
    />
  );
}
