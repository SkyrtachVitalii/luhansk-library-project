import Link from "next/link";
import styles from "./ComingSoon.module.scss";

interface ComingSoonProps {
  title: string;
  description: string;
  badge?: string;
  backHref?: string;
  backLabel?: string;
}

export default function ComingSoon({
  title,
  description,
  badge = "Розділ оновлюється",
  backHref = "/",
  backLabel = "Повернутися на головну",
}: Readonly<ComingSoonProps>) {
  return (
    <section className={styles.container}>
      <div className={styles.card}>
        <span className={styles.badge}>{badge}</span>
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.description}>{description}</p>
        <Link href={backHref} className={styles.backLink}>
          {backLabel}
        </Link>
      </div>
    </section>
  );
}
