import {
  changelogPath,
  liveReleases,
  RELEASES,
  type Release,
  type ReleaseLink,
} from "@/releases/releases";
import { addDays, todayIso } from "@/time/buffaloDate";

/**
 * The one log behind What's new and /changelog. It reads only live releases,
 * so nothing here can show a change before it ships.
 */
export interface ShipEntry {
  /** `date:id`, unique across the log. */
  key: string;
  /** Buffalo date it went live, YYYY-MM-DD. */
  date: string;
  title: string;
  says: string;
  /** Where it lives, from its first link: PROJECTS, FUNDING, DEVELOPERS. */
  area: string;
  href: string;
  links: readonly ReleaseLink[];
}

export function shipLog(
  today: string = todayIso(),
  releases: readonly Release[] = RELEASES,
): ShipEntry[] {
  return liveReleases(today, releases).flatMap((release) =>
    release.items.map((item) => {
      const first = item.links[0];
      return {
        key: `${release.date}:${item.id}`,
        date: release.date,
        title: item.title,
        says: item.says,
        area: areaOf(first?.href),
        href: changelogPath(release.date, item),
        links: item.links,
      };
    }),
  );
}

function areaOf(href: string | undefined): string {
  const segment = href?.replace(/^\/+/, "").split(/[/#?.]/)[0] ?? "";
  return segment ? segment.toUpperCase() : "BUFFALO";
}

/** What shipped after the day this person last looked; everything if never. */
export function newSince(
  log: readonly ShipEntry[],
  seen: string | null,
): ShipEntry[] {
  return seen ? log.filter((entry) => entry.date > seen) : [...log];
}

const WEEKDAY = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  timeZone: "UTC",
});
const MONTH_DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** "Friday" within the last week, else "Dec 3". */
export function sinceLabel(day: string, today: string = todayIso()): string {
  const date = new Date(`${day}T12:00:00Z`);
  return day > addDays(today, -7)
    ? WEEKDAY.format(date)
    : MONTH_DAY.format(date);
}

export function stampParts(day: string): { day: string; month: string } {
  const date = new Date(`${day}T12:00:00Z`);
  return {
    day: String(date.getUTCDate()),
    month: date
      .toLocaleString("en-US", { month: "short", timeZone: "UTC" })
      .toUpperCase(),
  };
}
