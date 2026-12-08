import type { Metadata } from "next";
import RegisterForm from "@/components/RegisterForm/RegisterForm";

export const metadata: Metadata = {
  title: "Стати читачем",
  description:
    "Як стати читачем Луганської обласної універсальної наукової бібліотеки та заповнити онлайн-анкету.",
};

export default function BeReaderPage() {
  return (
    <section className="py-10">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-bold mb-2">Стати читачем бібліотеки</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">
          Користуватися послугами та електронними ресурсами ЛОУНБ може кожен
          охочий. Заповніть форму нижче для створення облікового запису читача.
        </p>
      </div>
      <RegisterForm />
    </section>
  );
}
