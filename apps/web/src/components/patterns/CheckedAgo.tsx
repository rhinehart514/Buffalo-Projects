"use client";

import { useMinuteClock } from "@/lib/useMinuteClock";
import { buffaloDayNumber } from "@/time/buffaloDate";
import { MINUTE_MS, HOUR_MS } from "@/time/duration";

/** "just now", "12 minutes ago", "2 hours ago", "yesterday", "8 days ago". */
export function checkedAgo(at: Date, now: number, dayOnly = false): string {
  const gap = now - at.getTime();
  if (!dayOnly && gap < HOUR_MS) {
    const minutes = Math.max(0, Math.floor(gap / MINUTE_MS));
    if (minutes < 1) {
      return "just now";
    }
    return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  }
  const days = buffaloDayNumber(now) - buffaloDayNumber(at.getTime());
  if (days <= 0) {
    if (dayOnly) {
      return "today";
    }
    const hours = Math.floor(gap / HOUR_MS);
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
