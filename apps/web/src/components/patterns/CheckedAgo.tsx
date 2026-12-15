"use client";

import { useMinuteClock } from "@/lib/useMinuteClock";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Buffalo's calendar day, for a check recorded as a day with no time.
const BUFFALO_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dayNumber(date: Date): number {
  return Date.parse(`${BUFFALO_DAY.format(date)}T00:00:00Z`) / (24 * HOUR);
}

/** "just now", "12 minutes ago", "2 hours ago", "yesterday", "8 days ago". */
export function checkedAgo(at: Date, now: number, dayOnly = false): string {
  const gap = now - at.getTime();
  if (!dayOnly && gap < HOUR) {
    const minutes = Math.max(0, Math.floor(gap / MINUTE));
    if (minutes < 1) {
      return "just now";
    }
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  }
  const days = dayNumber(new Date(now)) - dayNumber(at);
  if (days <= 0) {
    if (dayOnly) {
      return "today";
    }
    const hours = Math.floor(gap / HOUR);
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * How long ago a stamp's check was, by the reader's clock, after the exact
 * time the server printed: ", 2 hours ago". Nothing on the server or the
 * first render, so a cached page never hydrates a stale "ago"; it fades in
 * after mount and moves on each minute.
 */
export function CheckedAgo({
  at,
  dayOnly = false,
}: {
  /** The check, as an ISO time or a Buffalo day ("2026-12-07"). */
  at: string;
  dayOnly?: boolean;
}) {
  const now = useMinuteClock();
  const checked = new Date(dayOnly ? `${at}T12:00:00Z` : at);
  if (now === null || Number.isNaN(checked.getTime())) {
    return null;
  }
  return (
    <span data-slot="checked-ago">, {checkedAgo(checked, now, dayOnly)}</span>
  );
}
