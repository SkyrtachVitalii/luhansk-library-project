import type { Metadata } from "next";
import ComingSoon from "@/components/ComingSoon/ComingSoon";

export const metadata: Metadata = {
  title: "Задати питання",
  description:
    "Сервіс звернень та бібліографічних запитань до бібліотекарів ЛОУНБ.",
};

export default function ECatalogAskPage() {
  return (
    <ComingSoon
      title="Задати питання"
      description="Онлайн-форма звернень та бібліографічних консультацій готується до запуску. Для замовлення літератури ви також можете скористатися кнопкою «Читацький запит» у каталозі."
      backHref="/e-catalog"
      backLabel="Повернутися до електронного каталогу"
    />
  );
}
