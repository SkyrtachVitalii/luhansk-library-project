import { CATALOG_SEARCH_RULES } from "../constants/catalog-defaults";
import styles from "./CatalogWorkspace.module.scss";

export default function CatalogSearchRules() {
  return (
    <section
      aria-labelledby="catalog-rules-heading"
      className={styles.rulesContainer}
    >
      <h2 id="catalog-rules-heading">Правила пошуку</h2>

      {CATALOG_SEARCH_RULES.map((rule) => (
        <div key={rule.number} className={styles.ruleGroup}>
          {rule.paragraphs.map((paragraph, idx) => (
            <p key={idx}>
              {idx === 0 && (
                <span className="mr-1.5 font-semibold">{rule.number}</span>
              )}
              {paragraph}
            </p>
          ))}
        </div>
      ))}
    </section>
  );
}
