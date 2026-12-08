import type { Metadata } from "next";
import Header from "@/components/Header/Header";
import Footer from "@/components/Footer/Footer";
import RegisterForm from "@/components/RegisterForm/RegisterForm";
import styles from "./Register.module.scss";

export const metadata: Metadata = {
  title: "Реєстрація читача",
  description:
    "Реєстрація нового читача Луганської обласної універсальної наукової бібліотеки.",
};

export default function RegisterPage() {
  return (
    <div className="wrapper">
      <Header />
      <main className={`container ${styles.registerWrapper}`}>
        <RegisterForm />
      </main>
      <Footer />
    </div>
  );
}
