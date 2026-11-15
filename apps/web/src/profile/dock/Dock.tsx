"use client";

// The floating dock: one small plate held 16 px off the leading edge,
// level with the page title. At rest it is a column of icons; under the
// pointer, or when the keyboard is inside it, it opens over the page to
// show each label and its key. On a phone it becomes a bar at the foot.

import Image from "next/image";
import { Link } from "next-view-transitions";
import { useState } from "react";

import { Face, Key } from "../parts";

import type { DockHref, DockItem, DockProps } from "./contract";
import styles from "./Dock.module.css";

/** Resting width in px the page leaves clear for this dock at desktop sizes. */
export const DOCK_WIDTH = 64;

/**
 * Glyphs on a 24 grid, drawn at 20 with a 1.5 px stroke (non-scaling, so it
 * stays 1.5 px whatever the size). Paths follow Lucide (ISC). The part
 * marked `fill` takes a soft fill when the destination is current.
 */
const GLYPHS: Record<DockHref, { fill: string; rest: readonly string[] }> = {
  // Home: a calendar, because home opens on the week.
  "/app": {
    fill: "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
    rest: ["M16 2v4", "M8 2v4", "M3 10h18"],
  },
  "/app/team": {
    fill: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    rest: [
      "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
      "M22 21v-2a4 4 0 0 0-3-3.87",
      "M16 3.13a4 4 0 0 1 0 7.75",
    ],
  },
};

function Glyph({ href }: { href: DockHref }) {
  const glyph = GLYPHS[href];
  return (
    <svg
      className={styles["glyph"]}
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path className={styles["fill"]} d={glyph.fill} />
      {glyph.rest.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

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
  // A face that lands after the dock is drawn fades in; one that was there does not.
  const [arrived] = useState(!you);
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
                  <Glyph href={item.href} />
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
              <Face person={you} size={28} fade={arrived} />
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
