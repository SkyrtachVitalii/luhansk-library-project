import type { Metadata } from "next";
import ComingSoon from "@/components/ComingSoon/ComingSoon";

export const metadata: Metadata = {
  title: "Нові надходження",
  description:
    "Нові надходження до фонду Луганської обласної універсальної наукової бібліотеки.",
};

export default function ECatalogNewArrivalsPage() {
  return (
    <ComingSoon
      title="Нові надходження"
      description="Розділ огляду нових надходжень до бібліотечного фонду готується до запуску. Поки ви можете знайти потрібні видання через основну форму пошуку."
      backHref="/e-catalog"
      backLabel="Повернутися до електронного каталогу"
    />
  );
}
