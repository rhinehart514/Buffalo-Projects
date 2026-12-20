import { liveReleases, RELEASE_RUN, type Release } from "@/releases/releases";

/*
 * Where the holiday card stands for the workspace (canvas: Explore ·
 * Releases as presents). The pop-up, the sidebar item and the toast all say
 * the same thing, read from the release log, so they never promise a door
 * that hasn't shipped: a sealed door shows no titles.
 */

/** The last door. The card stays one click away until this day. */
export const SEASON_LAST_DOOR = "2027-01-05";

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Releases ship Monday to Friday; a weekend door stays shut. */
export function isWeekend(date: string): boolean {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

/** Every door's date on the calendar, Dec 18 to Jan 1, then Jan 5. Weekends included: they are drawn, and marked off. */
export function seasonDoorDates(): string[] {
  const dates: string[] = [];
  for (
    let day: string = RELEASE_RUN.from;
    day <= RELEASE_RUN.to;
    day = addDays(day, 1)
  ) {
    dates.push(day);
  }
  return [...dates, SEASON_LAST_DOOR];
}

/** A door is named by its day of the month: Door 18, Door 31, Door 1. */
export function doorNumber(date: string): number {
  return Number(date.slice(8, 10));
}

/** "Wed Dec 17". */
export function doorDay(date: string): string {
  return new Date(`${date}T12:00:00Z`)
    .toLocaleDateString("en-US", {
      timeZone: "UTC",
      weekday: "short",
      month: "short",
      day: "numeric",
    })
    .replace(",", "");
}

export interface SeasonNow {
  /** The newest open door and what's behind it, or null before Day 1. */
  open: Release | null;
  /** The next sealed door, or null once Jan 5 is past. */
  next: { date: string; number: number; when: string } | null;
  /** The card is offered from now until the last door. */
  showing: boolean;
}

/** "tonight", "tomorrow" or "Wed Dec 17": when the next door opens. */
function whenOpens(today: string, date: string): string {
  if (date <= today) {
    return "tonight";
  }
  if (date === addDays(today, 1)) {
    return "tomorrow";
  }
  return doorDay(date);
}

export function seasonNow(today: string): SeasonNow {
  const live = liveReleases(today);
  const open = live[0] ?? null;
  const shipped = new Set(live.map((release) => release.date));
  const nextDate = seasonDoorDates().find(
    (date) =>
      !isWeekend(date) && !shipped.has(date) && date >= (open?.date ?? ""),
  );
  return {
    open,
    next: nextDate
      ? {
          date: nextDate,
          number: doorNumber(nextDate),
          when: whenOpens(today, nextDate),
        }
      : null,
    showing: today <= SEASON_LAST_DOOR,
  };
}

/** The pop-up's line over the list: "Behind Door 15 · Open now". */
export function insideLabel(now: SeasonNow): string {
  if (now.open) {
    return `Behind Door ${doorNumber(now.open.date)} · Open now`;
  }
  return now.next
    ? `Behind Door ${now.next.number} · Opens ${now.next.when}`
    : "Every door is open";
}

/** When the next door opens, as a sentence: "Door 16 opens tonight." */
export function nextDoorSentence(now: SeasonNow): string {
  if (!now.next) {
    return "Every door is open.";
  }
  const { number, when, date } = now.next;
  const relative = when === "tonight" || when === "tomorrow";
  if (now.open) {
    return `Door ${number} opens ${relative ? when : `on ${when}`}.`;
  }
  return relative
    ? `The first opens ${when}, ${doorDay(date)}.`
    : `The first opens ${when}.`;
}
