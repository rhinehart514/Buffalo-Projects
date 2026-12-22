import { addDays, todayIso, weekStart } from "@/time/buffaloDate";

/**
 * Plain /events is a cached page: seven days from today. A later week and the
 * events first listed this week are cached pages of their own behind the same
 * public address, so what a visitor shares stays /events?week=2027-01-04 or
 * /events?new=1.
 */
export const EVENTS_PATH = "/events";
export const EVENTS_NEW_PATH = "/events/new";
export const EVENTS_WEEK_PATH = "/events/week";

/** How far ahead a week can be opened: half a year. */
const WEEKS_AHEAD = 26;

/** The public address of a week, optionally narrowed. */
export function eventsHref({
  week = null,
  only = null,
}: {
  /** The week's Monday, or null for the seven days from today. */
  week?: string | null;
  only?: "builders" | "free" | null;
}): string {
  const params = new URLSearchParams();
  if (week) {
    params.set("week", week);
  }
  if (only) {
    params.set("only", only);
  }
  return params.size ? `${EVENTS_PATH}?${params}` : EVENTS_PATH;
}

/**
 * The Monday of the week a date is in, when that week is still to come and
 * within half a year. Null for this week, a past one and anything that isn't
 * a date.
 */
export function laterWeek(value: string, today: string): string | null {
  let monday: string;
  try {
    monday = weekStart(value);
  } catch {
    return null;
  }
  const current = weekStart(today);
  return monday > current && monday <= addDays(current, WEEKS_AHEAD * 7)
    ? monday
    : null;
}

export interface EventsRoute {
  readonly kind: "rewrite" | "redirect";
  readonly url: URL;
}

/**
 * Where a request for the events page goes: `?new=1` and a later `?week=` to
 * their cached pages, any other `week` or `new` to the address without it,
 * and a direct hit on a cached page back to its public address. Null leaves
 * the request alone.
 */
export function eventsRoute(
  url: URL,
  today: string = todayIso(),
): EventsRoute | null {
  const destination = new URL(url.href);
  if (url.pathname === EVENTS_NEW_PATH) {
    destination.pathname = EVENTS_PATH;
    destination.search = "?new=1";
    return { kind: "redirect", url: destination };
  }
  if (url.pathname.startsWith(`${EVENTS_WEEK_PATH}/`)) {
    destination.pathname = EVENTS_PATH;
    destination.searchParams.set(
      "week",
      url.pathname.slice(EVENTS_WEEK_PATH.length + 1),
    );
    return { kind: "redirect", url: destination };
  }
  if (url.pathname !== EVENTS_PATH) {
    return null;
  }
  if (url.searchParams.get("new") === "1") {
    destination.pathname = EVENTS_NEW_PATH;
    return { kind: "rewrite", url: destination };
  }
  const week = url.searchParams.get("week");
  if (week === null && !url.searchParams.has("new")) {
    return null;
  }
  destination.searchParams.delete("new");
  destination.searchParams.delete("week");
  const monday = week === null ? null : laterWeek(week, today);
  if (monday) {
    destination.pathname = `${EVENTS_WEEK_PATH}/${monday}`;
    return { kind: "rewrite", url: destination };
  }
  return { kind: "redirect", url: destination };
}
