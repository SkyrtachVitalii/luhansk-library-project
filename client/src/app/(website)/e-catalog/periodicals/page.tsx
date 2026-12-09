import type { Metadata } from "next";
import ComingSoon from "@/components/ComingSoon/ComingSoon";

export const metadata: Metadata = {
  title: "Періодичні видання",
  description:
    "Розділ періодичних видань електронного каталогу Луганської обласної універсальної наукової бібліотеки.",
};

export default function ECatalogPeriodicalsPage() {
  return (
    <ComingSoon
      title="Періодичні видання"
      description="Каталог періодичних видань та аналітичних розписів статей готується до запуску. Поки ви можете скористатися основним пошуком в електронному каталозі."
      backHref="/e-catalog"
      backLabel="Повернутися до електронного каталогу"
    />
  );
}
