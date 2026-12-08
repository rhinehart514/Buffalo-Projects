const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function count(value: number, one: string): string {
  return `${value} ${value === 1 ? one : `${one}s`} ago`;
}

/**
 * How long ago something was read, in words a stranger reads at a glance:
 * "just now", "3 hours ago", "yesterday", "4 days ago", then the date.
 */
export function timeAgo(iso: string | null, now: number = Date.now()): string {
  if (!iso) {
    return "not yet";
  }
  const at = Date.parse(iso);
  if (Number.isNaN(at)) {
    return "not yet";
  }
  const gap = Math.max(0, now - at);
  if (gap < MINUTE) {
    return "just now";
  }
  if (gap < HOUR) {
    return count(Math.floor(gap / MINUTE), "minute");
  }
  if (gap < DAY) {
    return count(Math.floor(gap / HOUR), "hour");
  }
  const days = Math.floor(gap / DAY);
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
    timeZone: "America/New_York",
  });
}

/** "checked 3 hours ago": when a line or project was last read at its source. */
export function checkedAgo(iso: string | null, now?: number): string {
  return iso ? `checked ${timeAgo(iso, now)}` : "not checked yet";
}
