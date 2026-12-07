"use client";

import type { CSSProperties } from "react";

import styles from "./CommitStrip.module.css";
import { plural } from "./modelShared";

const DAY_MS = 86_400_000;
const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** What the strip says in words: how many, over how long, and the last day. */
export function commitWords(days: readonly number[], nowMs: number): string {
  const total = days.reduce((sum, count) => sum + count, 0);
  let last = -1;
  days.forEach((count, index) => {
    if (count > 0) {
      last = index;
    }
  });
  const lastDay =
    last === -1
      ? null
      : MONTH_DAY.format(new Date(nowMs - (days.length - 1 - last) * DAY_MS));
  return `${plural(total, "commit", "commits", true)} in the last ${days.length} days${
    lastDay ? `, the last on ${lastDay}` : ""
  }`;
}

/** True when the days hold a strip worth drawing: two or more, some commits. */
export function hasCommits(days: readonly number[]): boolean {
  return days.length >= 2 && days.some((count) => count > 0);
}

/**
 * The owner's commits by day, as GitHub reported them: one bar a day, oldest
 * on the left and today on the right, its height that day's count against
 * the busiest day. Labelled, with the same in words for a screen reader.
 * Nothing when the source reports no days or no commits in them: a flat
 * strip would only repeat what the stage already says.
 */
export function CommitStrip({
  days,
  nowMs,
  label = true,
}: {
  /** Commits per day, oldest first, today last. */
  days: readonly number[];
  nowMs: number;
  /** The caption beside it; a table column already names it. */
  label?: boolean;
}) {
  if (!hasCommits(days)) {
    return null;
  }
  const busiest = Math.max(...days);
  const words = commitWords(days, nowMs);
  return (
    <span className={styles["strip"]}>
      <span role="img" aria-label={words} className={styles["bars"]}>
        {days.map((count, index) => (
          <span
            key={index}
            data-on={count > 0 ? "" : undefined}
            // SAFETY: a custom property is a valid style key that React's type omits.
            style={{ "--h": count / busiest } as CSSProperties}
          />
        ))}
      </span>
      {label ? (
        <span className={styles["label"]} aria-hidden>
          Commits, {days.length} days
        </span>
      ) : null}
    </span>
  );
}
