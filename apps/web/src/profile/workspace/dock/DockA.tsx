"use client";

// Candidate A, the rail: a slim column on the field's leading edge. No ground
// of its own; the current place is a soft sunk plane and a heavier, filled
// icon, so it reads without colour. Labels float beside an icon on hover and
// on keyboard focus. Below 720 px the same items become a bar at the foot.

import { Link } from "next-view-transitions";
import { useId, type ReactNode } from "react";

import { Face, Key } from "../parts";

import type { DockHref, DockItem, DockProps } from "./contract";
import styles from "./DockA.module.css";

/** Resting width in px the page leaves clear for this dock at desktop sizes. */
export const DOCK_WIDTH = 72;

/**
 * Icons on a 24 grid, painted at a true 1.5 px (2 px when current) whatever
 * size they draw at. Shapes marked `data-fill` take a soft fill when current.
 */
const GLYPHS: Record<DockHref, ReactNode> = {
  "/app": (
    <>
      <path
        data-fill
        d="M3.75 7.25a2.5 2.5 0 0 1 2.5-2.5h3.1a1.5 1.5 0 0 1 1.06.44l1.65 1.65a1.5 1.5 0 0 0 1.06.44h4.63a2.5 2.5 0 0 1 2.5 2.5v7.47a2.5 2.5 0 0 1-2.5 2.5H6.25a2.5 2.5 0 0 1-2.5-2.5z"
      />
      <path d="M3.75 10.25h16.5" />
    </>
  ),
  "/app/people": (
    <>
      <circle data-fill cx="9" cy="8" r="3.5" />
      <path d="M2.75 19.25v-.5a4.5 4.5 0 0 1 4.5-4.5h3.5a4.5 4.5 0 0 1 4.5 4.5v.5" />
      <path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8" />
      <path d="M18.25 14.4a4.5 4.5 0 0 1 3 4.35v.5" />
    </>
  ),
  "/app/calls": (
    <>
      <rect data-fill x="3.75" y="5.25" width="16.5" height="15" rx="2.5" />
      <path d="M8.25 3.25v4" />
      <path d="M15.75 3.25v4" />
      <path d="M3.75 10.25h16.5" />
    </>
  ),
  // A team is its people and its agent: a circle meeting a rounded square.
  "/app/team": (
    <>
      <circle data-fill cx="8" cy="8" r="4.25" />
      <rect x="12.25" y="12.25" width="8" height="8" rx="2" />
    </>
  ),
};

function Glyph({ href }: { href: DockHref }) {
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
      {GLYPHS[href]}
    </svg>
  );
}

/** Where the person is: a project page belongs to Projects. */
function isCurrent(href: string, pathname: string): boolean {
  if (href === "/app") {
    return pathname === "/app" || pathname.startsWith("/app/project/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Destination({ item, current }: { item: DockItem; current: boolean }) {
  const labelId = useId();
  return (
    <Link
      href={item.href}
      className={styles["item"]}
      aria-current={current ? "page" : undefined}
      aria-labelledby={labelId}
    >
      <Glyph href={item.href} />
      <span className={styles["tip"]} id={labelId}>
        {item.label}
        <Key on="dark">{item.hint}</Key>
      </span>
    </Link>
  );
}

export function DockA({ items, pathname, you }: DockProps) {
  const homeId = useId();
  const settingsCurrent = isCurrent("/app/settings", pathname);
  return (
    <nav className={styles["rail"]} aria-label="Your profile">
      <Link href="/" className={styles["mark"]} aria-labelledby={homeId}>
        <span aria-hidden>BP</span>
        <span className={styles["tip"]} id={homeId}>
          Buffalo Projects
        </span>
      </Link>
      <div className={styles["items"]}>
        {items.map((item) => (
          <Destination
            key={item.href}
            item={item}
            current={isCurrent(item.href, pathname)}
          />
        ))}
      </div>
      <Link
        href="/app/settings"
        className={styles["you"]}
        aria-label="Settings"
        aria-current={settingsCurrent ? "page" : undefined}
      >
        {you ? (
          <Face person={you} size={28} />
        ) : (
          <span className={styles["waiting"]} aria-hidden />
        )}
        <span className={styles["tip"]} aria-hidden>
          Settings
        </span>
      </Link>
    </nav>
  );
}
