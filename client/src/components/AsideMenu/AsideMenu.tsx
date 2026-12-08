"use client";

import React, { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuItem, TimeoutId } from "@/types";
import styles from "./AsideMenu.module.scss";

interface AsideMenuProps {
  items: MenuItem[];
}

const subscribeToHash = (onStoreChange: () => void) => {
  let clickTimer: TimeoutId = null;
  const handleClick = () => {
    clickTimer = setTimeout(onStoreChange, 50);
  };

  window.addEventListener("hashchange", onStoreChange);
  window.addEventListener("click", handleClick);

  return () => {
    window.removeEventListener("hashchange", onStoreChange);
    window.removeEventListener("click", handleClick);
    if (clickTimer) clearTimeout(clickTimer);
  };
};

const getHashSnapshot = () => window.location.hash;
const getServerHashSnapshot = () => "";

const AsideMenu: React.FC<AsideMenuProps> = ({ items }) => {
  const pathname = usePathname();
  const currentHash = useSyncExternalStore(
    subscribeToHash,
    getHashSnapshot,
    getServerHashSnapshot,
  );

  const isActive = (itemHref: string) => {
    // Формуємо повний поточний шлях (шлях + якір)
    const currentFullUrl = pathname + currentHash;

    // 1. Повне точне співпадіння (Пріоритет №1)
    // Наприклад: item="/reports#stat" === current="/reports#stat" -> TRUE
    if (itemHref === currentFullUrl) {
      return true;
    }

    // 2. Співпадіння по шляху, АЛЕ тільки якщо немає активного хешу (Пріоритет №2)
    // Це для пункту "/reports". Він буде активним, тільки якщо ми просто на "/reports",
    // а не на "/reports#stat"
    if (itemHref === pathname && currentHash === "") {
      return true;
    }

    return false;
  };

  return (
    <aside className="layout-sidebar">
      <nav className={styles.menuContainer}>
        {items.map((item) => {
          const isExternal = item.href.startsWith("http");
          // Обчислюємо активний стан
          const activeClass = isActive(item.href) ? styles.active : "";

          if (isExternal) {
            return (
              <a
                key={item.id}
                href={item.href}
                className={`${styles.menuItem} ${activeClass}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {item.name}
              </a>
            );
          }

          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={item.prefetch}
              className={`${styles.menuItem} ${activeClass}`}
            >
              {item.name}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
};

export default AsideMenu;
