import { BUFFALO_TIME_ZONE } from "./buffaloDate";
import { MINUTE_MS, HOUR_MS, DAY_MS } from "./duration";

/**
 * - `words`: "just now", "3 hours ago", "yesterday", "4 days ago", then the
 *   date (Buffalo time, with the year once it is ~10 months back). For people.
 * - `short`: "just now", "6 min ago", "6 h ago", "3 d ago", then "2 mo ago"
 *   from 60 days. For dense status lines.
 * - `shortDate`: "just now" under 2 minutes, "12 min ago", "5 h ago",
 *   "3 d ago", then the date from 14 days. For admin tables.
 */
export type AgoStyle = "words" | "short" | "shortDate";

function count(value: number, one: string): string {
  return `${value} ${value === 1 ? one : `${one}s`} ago`;
}

function words(gap: number, at: number): string {
  if (gap < MINUTE_MS) {
    return "just now";
  }
  if (gap < HOUR_MS) {
    return count(Math.floor(gap / MINUTE_MS), "minute");
  }
  if (gap < DAY_MS) {
    return count(Math.floor(gap / HOUR_MS), "hour");
  }
  const days = Math.floor(gap / DAY_MS);
  if (days === 1) {
    return "yesterday";
  }
  if (days < 7) {
    return `${days} days ago`;
  }
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: days > 300 ? "numeric" : undefined,
    timeZone: BUFFALO_TIME_ZONE,
  });
}

function short(gap: number, at: number, style: "short" | "shortDate"): string {
  const minutes = Math.floor(gap / MINUTE_MS);
  if (minutes < (style === "short" ? 1 : 2)) {
    return "just now";
  }
  if (gap < HOUR_MS) {
    return `${minutes} min ago`;
  }
  if (gap < DAY_MS) {
    return `${Math.floor(gap / HOUR_MS)} h ago`;
  }
  const days = Math.floor(gap / DAY_MS);
  if (style === "short") {
    return days < 60 ? `${days} d ago` : `${Math.floor(days / 30)} mo ago`;
  }
  if (days < 14) {
    return `${days} d ago`;
  }
  return new Date(at).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * How long ago `iso` was. A missing or unreadable time is "not yet" in
 * `words` and empty in the short styles. A future time reads "just now".
 */
export function timeAgo(
  iso: string | null | undefined,
  now: number = Date.now(),
  style: AgoStyle = "words",
): string {
  const at = iso ? Date.parse(iso) : Number.NaN;
  if (Number.isNaN(at)) {
    return style === "words" ? "not yet" : "";
  }
  const gap = Math.max(0, now - at);
  return style === "words" ? words(gap, at) : short(gap, at, style);
}
