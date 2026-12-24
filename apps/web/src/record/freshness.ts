import { BUFFALO_TIME_ZONE } from "@/time/buffaloDate";
import { DAY_MS } from "@/time/duration";

/**
 * How current a statement is. Age is always reported, however old: a record
 * that hides its age cannot be trusted, so nothing here suppresses it.
 */
export type FreshnessTone = "live" | "recent" | "aging" | "stale";

export interface Freshness {
  readonly tone: FreshnessTone;
  /** Whole days between the statement and the clock. Never negative. */
  readonly days: number;
  /** "today", "3 days ago", "5 weeks ago", "8 months ago". */
  readonly ago: string;
  /** The calendar day in Buffalo: "Oct 28", or "Oct 28, 2025" in another year. */
  readonly date: string;
}

export type InstantInput = string | number | Date | null | undefined;

/** Milliseconds for an ISO string, number or Date; null when unreadable. */
export function instantMs(value: InstantInput): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const ms =
    value instanceof Date ? value.getTime() : new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

function agoLabel(days: number): string {
  if (days < 1) {
    return "today";
  }
  if (days < 2) {
    return "yesterday";
  }
  if (days < 14) {
    return `${days} days ago`;
  }
  if (days < 63) {
    return `${Math.floor(days / 7)} weeks ago`;
  }
  if (days < 548) {
    return `${Math.floor(days / 30)} months ago`;
  }
  return "over a year ago";
}

/** The Buffalo calendar day: "Oct 28", or "Oct 28, 2025" in another year. */
export function dayLabel(ms: number, nowMs: number): string {
  const sameYear =
    new Intl.DateTimeFormat("en-US", {
      timeZone: BUFFALO_TIME_ZONE,
      year: "numeric",
    }).format(ms) ===
    new Intl.DateTimeFormat("en-US", {
      timeZone: BUFFALO_TIME_ZONE,
      year: "numeric",
    }).format(nowMs);
  return new Intl.DateTimeFormat("en-US", {
    timeZone: BUFFALO_TIME_ZONE,
    month: "short",
    day: "numeric",
    year: sameYear ? undefined : "numeric",
  }).format(ms);
}

/**
 * Buckets: within a week is live, within a month recent, within three months
 * aging, older is stale. The clock is passed in so a render never reads a
 * stale module-load time.
 */
export function describeAge(at: InstantInput, nowMs: number): Freshness | null {
  const ms = instantMs(at);
  if (ms === null) {
    return null;
  }
  const days = Math.max(0, Math.floor((nowMs - ms) / DAY_MS));
  const tone: FreshnessTone =
    days <= 7 ? "live" : days <= 30 ? "recent" : days <= 90 ? "aging" : "stale";
  return { tone, days, ago: agoLabel(days), date: dayLabel(ms, nowMs) };
}

/** The newest of several instants; null when none is readable. */
export function newestInstant(values: readonly InstantInput[]): number | null {
  let newest: number | null = null;
  for (const value of values) {
    const ms = instantMs(value);
    if (ms !== null && (newest === null || ms > newest)) {
      newest = ms;
    }
  }
  return newest;
}
