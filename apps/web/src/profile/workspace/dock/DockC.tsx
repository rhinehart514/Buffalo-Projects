"use client";

// The word column: the dock is type. The wordmark, four destinations as
// words, and you at the foot, set straight on the field. Where you are reads
// through weight and ink, and one sunk plane that slides to it.

import { Link } from "next-view-transitions";
import { useEffect, useState, type CSSProperties } from "react";

import { Clock, Face } from "../parts";

import type { DockItem, DockProps } from "./contract";
import styles from "./DockC.module.css";

/** Resting width in px the page leaves clear for this dock at desktop sizes. */
export const DOCK_WIDTH = 192;

/** Which item a path sits under; a project page sits under Projects. */
function currentIndex(items: readonly DockItem[], pathname: string): number {
  if (pathname === "/app" || pathname.startsWith("/app/project/")) {
    return items.findIndex((item) => item.href === "/app");
  }
  return items.findIndex(
    (item) =>
      item.href !== "/app" &&
      (pathname === item.href || pathname.startsWith(`${item.href}/`)),
  );
}

/**
 * Where the plane last rested. Each screen mounts its own dock, so the plane
 * starts where the previous screen left it and slides to the new place.
 */
let lastIndex: number | null = null;

export function DockC({ items, pathname, you }: DockProps) {
  const index = currentIndex(items, pathname);
  const [shown, setShown] = useState(() =>
    lastIndex !== null && index >= 0 ? lastIndex : index,
  );
  useEffect(() => {
    if (index < 0) {
      return undefined;
    }
    // One frame at the old place, then the transition carries it over.
    const frame = window.requestAnimationFrame(() => setShown(index));
    lastIndex = index;
    return () => window.cancelAnimationFrame(frame);
  }, [index]);

  return (
    <nav
      className={styles["dock"]}
      aria-label="Your profile"
      style={{ "--count": items.length } as CSSProperties}
    >
      <Link href="/" className={styles["wordmark"]}>
        Buffalo Projects
      </Link>
      <div className={styles["words"]}>
        <span
          className={styles["plane"]}
          data-shown={index >= 0 ? "true" : undefined}
          style={{ "--i": Math.max(shown, 0) } as CSSProperties}
          aria-hidden
        />
        {items.map((item, at) => (
          <Link
            key={item.href}
            href={item.href}
            className={styles["word"]}
            aria-current={at === index ? "page" : undefined}
            aria-keyshortcuts={item.hint}
          >
            <span className={styles["label"]}>{item.label}</span>
            <span className={styles["hint"]} aria-hidden>
              {item.hint}
            </span>
          </Link>
        ))}
      </div>
      <div className={styles["foot"]}>
        <span className={styles["time"]}>
          <Clock />
        </span>
        <Link
          href="/app/settings"
          className={styles["you"]}
          aria-label="Settings"
        >
          {you ? (
            <>
              <Face person={you} size={28} />
              <span className={styles["name"]}>{you.name}</span>
            </>
          ) : (
            <>
              <span className={styles["faceHold"]} />
              <span className={styles["nameHold"]} />
            </>
          )}
        </Link>
      </div>
    </nav>
  );
}
