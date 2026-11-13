"use client";

// The floating dock: one small plate held 16 px off the leading edge,
// centred in the viewport. At rest it is a column of icons; under the
// pointer, or when the keyboard is inside it, it opens over the page to
// show each label and its key. On a phone it becomes a bar at the foot.

import { Link } from "next-view-transitions";

import { Face, Key } from "../parts";

import type { DockHref, DockItem, DockProps } from "./contract";
import styles from "./DockB.module.css";

/** Resting width in px the page leaves clear for this dock at desktop sizes. */
export const DOCK_WIDTH = 64;

/**
 * Glyphs on a 24 grid, drawn at 20 with a 1.5 px stroke (non-scaling, so it
 * stays 1.5 px whatever the size). Paths follow Lucide (ISC). The part
 * marked `fill` takes a soft fill when the destination is current.
 */
const GLYPHS: Record<DockHref, { fill: string; rest: readonly string[] }> = {
  // Projects: four rounded squares, a set of things you made.
  "/app": {
    fill: "M4.5 3h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5zM15.5 3h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5zM15.5 14h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5zM4.5 14h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4a1.5 1.5 0 0 1 1.5-1.5z",
    rest: [],
  },
  "/app/people": {
    fill: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    rest: ["M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"],
  },
  "/app/calls": {
    fill: "m3 11 18-5v12L3 14v-3z",
    rest: ["M11.6 16.8a3 3 0 1 1-5.8-1.6"],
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
    return pathname === "/app" || pathname.startsWith("/app/project/");
  }
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function DockB({ items, pathname, you }: DockProps) {
  const inSettings = pathname.startsWith("/app/settings");
  return (
    <header>
      {/* Two lines: one line at 15 would run into a title 104 in. */}
      <Link href="/" className={styles["mark"]}>
        <span>Buffalo</span> <span>Projects</span>
      </Link>
      <nav className={styles["dock"]} aria-label="Your profile">
        <ul className={styles["list"]}>
          {items.map((item) => {
            const current = isCurrent(item, pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={styles["item"]}
                  aria-current={current ? "page" : undefined}
                >
                  <Glyph href={item.href} />
                  <span className={styles["more"]}>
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
