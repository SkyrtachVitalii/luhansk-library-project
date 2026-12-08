import type { Metadata } from "next";
import ComingSoon from "@/components/ComingSoon/ComingSoon";

export const metadata: Metadata = {
  title: "Календар подій",
  description:
    "Календар заходів та подій Луганської обласної універсальної наукової бібліотеки.",
};

export default function CalendarPage() {
  return (
    <ComingSoon
      title="Календар подій"
      description="Інтерактивний календар подій та заходів бібліотеки наразі оновлюється і буде доступний у наступному оновленні."
    />
  );
}
