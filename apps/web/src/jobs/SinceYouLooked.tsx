"use client";

import { useEffect, useState } from "react";

import styles from "./SinceYouLooked.module.css";

import { Link } from "@/components/common/Link";
import { dayLabel } from "@/record/freshness";
import { visitRecord } from "@/record/visitMemory";
import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";

/** One memory for the jobs list, wherever it is read (home, /jobs). */
const JOBS_KEY = "jobs";
const DAY_MS = 86_400_000;

/**
 * When this browser last looked at the jobs: undefined until mounted (the
 * server never knows), null on a first visit or when storage is blocked.
 * Reading it stamps this visit; within one visit it stays put, so every
 * reader on the page and the next page agree.
 */
export function useJobsLastLooked(): number | null | undefined {
  const [since, setSince] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    try {
      setSince(
        visitRecord(
          JOBS_KEY,
          [],
          Date.now(),
          window.localStorage,
          window.sessionStorage,
        ).since,
      );
    } catch {
      setSince(null);
    }
  }, []);
  return since;
}

/** "Tuesday" within the week, else "Dec 2". */
export function lookedLabel(since: number, now: number): string {
  return now - since < 6 * DAY_MS
    ? new Intl.DateTimeFormat("en-US", {
        timeZone: BUFFALO_TIME_ZONE,
        weekday: "long",
      }).format(since)
    : dayLabel(since, now);
}

/**
 * What a returning reader came back for: how many openings are new since
 * they last looked, and the way to them. Nothing on a first visit, when
 * nothing is new, or on the server, so a shared link never shows another
 * reader's history.
 */
export function JobsSinceYouLooked({
  firstSeen,
  windowStart,
  href = "/new-this-week#new-jobs",
}: {
  /** When each opening new this week was first seen, in ms. */
  firstSeen: readonly number[];
  /** Where the week's new list starts, in ms: older visits see the week. */
  windowStart: number;
  href?: string;
}) {
  const since = useJobsLastLooked();
  // The rows themselves say which came since: each carries when it was first
  // seen, and the list draws a blue edge on the new ones for a moment.
  useEffect(() => {
    if (since === undefined || since === null) {
      return;
    }
    for (const row of document.querySelectorAll<HTMLElement>(
      "[data-first-seen]",
    )) {
      if (Number(row.dataset["firstSeen"]) > since) {
        row.dataset["new"] = "";
      }
    }
  }, [since]);
  if (since === undefined || since === null) {
    return null;
  }
  const fresh = firstSeen.filter((at) => at > since).length;
  if (fresh === 0) {
    return null;
  }
  const now = Date.now();
  const words =
    since < windowStart
      ? `${fresh.toLocaleString("en-US")} new this week`
      : `${fresh.toLocaleString("en-US")} new since you looked on ${lookedLabel(since, now)}`;
  return (
    <p className={styles["pill"]} role="status">
      <span className={styles["dot"]} aria-hidden />
      <Link href={href}>{words}</Link>
    </p>
  );
}

/** A blue dot on an opening first seen after this browser last looked. */
export function NewSinceDot({ at }: { at: number }) {
  const since = useJobsLastLooked();
  if (since === undefined || since === null || at <= since) {
    return null;
  }
  return (
    <span className={styles["dot"]}>
      <span className="sr-only">New since you looked</span>
    </span>
  );
}
