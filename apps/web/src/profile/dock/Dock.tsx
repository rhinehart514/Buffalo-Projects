"use client";

// The floating dock: one small plate held 16 px off the leading edge,
// level with the page title. At rest it is a column of icons; under the
// pointer, or when the keyboard is inside it, it opens over the page to
// show each label and its key. On a phone it becomes a bar at the foot.

import Image from "next/image";
import { Link } from "next-view-transitions";

import type { DockHref, DockItem, DockProps } from "./contract";
import styles from "./Dock.module.css";

import { Face } from "@/components/ui/Face";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Key } from "@/components/ui/Key";

/** Resting width in px the page leaves clear for this dock at desktop sizes. */
export const DOCK_WIDTH = 64;

/** Each place's glyph: its fill part takes a soft fill when it is current. */
const GLYPH: Record<DockHref, IconName> = {
  // Home: a calendar, because home opens on the week.
  "/app": "calendar",
  "/app/team": "team",
};

function isCurrent(item: DockItem, pathname: string): boolean {
  if (item.href === "/app") {
    // Home holds the projects, one project, and adding them from GitHub.
    return (
      pathname === "/app" ||
      pathname.startsWith("/app/project/") ||
      pathname === "/app/import"
    );
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function Dock({ items, pathname, you }: DockProps) {
  const inSettings = pathname.startsWith("/app/settings");
  return (
    <header>
      {/* One line, small, above the dock: the title starts 40 down. */}
      <Link href="/" className={styles["mark"]}>
        <span>Buffalo</span> <span>Projects</span>
      </Link>
      <nav className={styles["dock"]} aria-label="Your profile">
        {/* The site's own mark heads the dock, level with the page title. */}
        <Link href="/" className={styles["logo"]} aria-label="Buffalo Projects">
          <Image src="/logo.png" alt="" width={28} height={28} />
        </Link>
        <ul className={styles["list"]}>
          {items.map((item) => {
            const current = isCurrent(item, pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={styles["item"]}
                  aria-label={item.label}
                  aria-current={current ? "page" : undefined}
                >
                  <Icon
                    name={GLYPH[item.href]}
                    size={20}
                    weight="regular"
                    className={styles["glyph"]}
                  />
                  <span className={styles["more"]} aria-hidden>
                    <span className={styles["label"]}>{item.label}</span>
                    <Key on={current ? "sunk" : undefined}>{item.hint}</Key>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <Link
          href="/app/settings"
          className={styles["item"]}
          data-you="true"
          aria-label="Settings"
          aria-current={inSettings ? "page" : undefined}
        >
          <span className={`${styles["glyph"]} ${styles["you"]}`}>
            {you ? (
              <Face person={you} size={28} />
            ) : (
              <span className={styles["blank"]} aria-hidden />
            )}
          </span>
          <span className={styles["more"]} aria-hidden>
            <span className={styles["label"]}>Settings</span>
          </span>
        </Link>
      </nav>
    </header>
  );
}
