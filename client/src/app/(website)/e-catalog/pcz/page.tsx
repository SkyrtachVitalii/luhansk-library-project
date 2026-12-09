import type { Metadata } from "next";
import ComingSoon from "@/components/ComingSoon/ComingSoon";

export const metadata: Metadata = {
  title: "ПЧЗ — Питання та відповіді",
  description:
    "Питання читачів та часті відповіді щодо користування електронним каталогом ЛОУНБ.",
};

export default function ECatalogPczPage() {
  return (
    <ComingSoon
      title="ПЧЗ (Поширені запитання)"
      description="Розділ поширених запитань читачів та довідкових відповідей готується до запуску. Правила пошуку вже доступні на головній сторінці каталогу."
      backHref="/e-catalog"
      backLabel="Повернутися до електронного каталогу"
    />
  );
}
