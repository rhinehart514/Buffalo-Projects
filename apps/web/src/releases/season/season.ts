import {
  doorNumber,
  isWeekend,
  SEASON_LAST_DOOR,
  seasonDoorDates,
} from "./handoff";

import { counted } from "@/lib/counted";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { liveReleases, RELEASES_PATH, type Release } from "@/releases/releases";

/*
 * Season's Launchings (canvas: Explore · Holiday card + advent calendar).
 * One door per day, Dec 18 to Jan 1, plus the last door on Jan 5. Releases
 * ship on weekdays; a weekend door is drawn but marked off and never opens.
 * A door opens only once its day is in the release log, so the calendar
 * never shows a title that hasn't shipped.
 */

export type DoorTone = "gold" | "blue" | "red" | "green";
export type DoorState = "open" | "tonight" | "sealed";

export interface SeasonDoor {
  date: string;
  /** Its day of the month: Door 18, Door 1, Door 5. */
  number: number;
  /** Release day of the run, 1 to 11; null for a weekend and the last door. */
  day: number | null;
  /** Saturday or Sunday: no release, the door stays shut. */
  weekend: boolean;
  /** Jan 5. */
  last: boolean;
  /** "Tue". */
  weekday: string;
  state: DoorState;
  release: Release | null;
  tone: DoorTone;
  /** Grid placement as drawn: row, column, rows, columns. */
  area: readonly [number, number, number, number];
}

/** Where each door sits in the 4 by 5 grid and its paper, as drawn (the canvas drew six rows from Dec 15; the run starts Dec 18, so its first row is gone). */
interface Drawn {
  area: SeasonDoor["area"];
  tone: DoorTone;
}

const DRAWN = new Map<number, Drawn>([
  [18, { area: [1, 1, 1, 1], tone: "blue" }],
  [19, { area: [1, 2, 1, 1], tone: "red" }],
  [25, { area: [1, 3, 2, 2], tone: "red" }],
  [20, { area: [2, 1, 1, 1], tone: "gold" }],
  [21, { area: [2, 2, 1, 1], tone: "blue" }],
  [22, { area: [3, 1, 1, 1], tone: "red" }],
  [23, { area: [3, 2, 1, 1], tone: "green" }],
  [24, { area: [3, 3, 1, 1], tone: "gold" }],
  [26, { area: [3, 4, 1, 1], tone: "blue" }],
  [27, { area: [4, 1, 1, 1], tone: "red" }],
  [28, { area: [4, 2, 1, 1], tone: "green" }],
  [29, { area: [4, 3, 1, 1], tone: "gold" }],
  [30, { area: [4, 4, 1, 1], tone: "blue" }],
  [31, { area: [5, 1, 1, 1], tone: "red" }],
  [1, { area: [5, 2, 1, 1], tone: "green" }],
  [5, { area: [5, 3, 1, 2], tone: "green" }],
]);

function at(date: string): Date {
  return new Date(`${date}T12:00:00Z`);
}

function format(date: string, options: Intl.DateTimeFormatOptions): string {
  return at(date).toLocaleDateString("en-US", { timeZone: "UTC", ...options });
}

/** Where a person who opens the card can start an account. */
export const SEASON_JOIN_PATH = "/projects";

/** From Jan 5 the last door is open and the early builder pass shows. */
export function isPassDay(today: string): boolean {
  return today >= SEASON_LAST_DOOR;
}

export function seasonDoors(today: string): SeasonDoor[] {
  const live = new Map(liveReleases(today).map((r) => [r.date, r]));
  let releaseDay = 0;
  return seasonDoorDates().map((date) => {
    const number = doorNumber(date);
    const release = live.get(date) ?? null;
    const last = date === SEASON_LAST_DOOR;
    const weekend = isWeekend(date);
    if (!last && !weekend) {
      releaseDay += 1;
    }
    const open = last ? isPassDay(today) : release !== null;
    const drawn = DRAWN.get(number) ?? { area: [1, 1, 1, 1], tone: "green" };
    return {
      date,
      number,
      day: last || weekend ? null : releaseDay,
      weekend,
      last,
      weekday: format(date, { weekday: "short" }),
      state: open ? "open" : date === today && !weekend ? "tonight" : "sealed",
      release,
      tone: drawn.tone,
      area: drawn.area,
    };
  });
}

/** The doors that open: every weekday's and Jan 5's. */
export function releaseDoors(doors: readonly SeasonDoor[]): SeasonDoor[] {
  return doors.filter((door) => !door.weekend);
}

/** "Dec 18 – Jan 5 · 1 open, 11 to go". Weekends don't count. */
export function countLine(doors: readonly SeasonDoor[]): string {
  const all = releaseDoors(doors).length;
  const open = doors.filter((door) => door.state === "open").length;
  const togo = all - open;
  const tail = togo === 0 ? `all ${all} open` : `${open} open, ${togo} to go`;
  return `Dec 18 – Jan 5 · ${tail}`;
}

/** The door a returning visitor wants: today's on a weekday, else the newest open, else the first. */
export function todaysDoor(
  doors: readonly SeasonDoor[],
  today: string,
): SeasonDoor {
  const first = doors[0] as SeasonDoor;
  return (
    doors.find((door) => door.date === today && !door.weekend) ??
    doors
      .filter((door) => door.state === "open" && door.date <= today)
      .at(-1) ??
    first
  );
}

/** "Day 2, Mon Dec 21" or, for a weekend and the last door, "Sat Dec 19". */
export function doorName(door: SeasonDoor): string {
  const when = format(door.date, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).replace(",", "");
  return door.day ? `Day ${door.day}, ${when}` : when;
}

/** "Saturday, Dec 20". */
export function longWhen(date: string): string {
  return format(date, { weekday: "long", month: "short", day: "numeric" });
}

/** On a weekend door: "The next door opens Monday, Dec 21." (after Jan 1 it's Jan 5). */
export function weekendNote(date: string): string {
  const next = seasonDoorDates().find((day) => day > date && !isWeekend(day));
  return next
    ? `The next door opens ${longWhen(next)}.`
    : "Every door is open.";
}

/** "Door 18 · Day 1 · Friday, December 18". */
export function tagKicker(door: SeasonDoor): string {
  const when = format(door.date, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  return [`Door ${door.number}`, door.day ? `Day ${door.day}` : null, when]
    .filter(Boolean)
    .join(" · ");
}

const WORDS = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
];

/** "Six things went live." */
export function tagSubline(count: number): string {
  if (count === 1) {
    return "One thing went live.";
  }
  const words = WORDS[count] ?? String(count);
  return `${words} things went live.`;
}

/** "6 releases inside". */
export function insideLine(release: Release | null): string {
  const count = release?.items.length ?? 0;
  return `${counted(count, "release")} inside`;
}

/** "Next door: Wed 16, opens tonight". */
export function nextDoorLine(door: SeasonDoor, today: string): string {
  const name = !door.last
    ? `${door.weekday} ${door.number}`
    : format(door.date, {
        weekday: "short",
        month: "short",
        day: "numeric",
      }).replace(",", "");
  if (door.state === "open") {
    return `Next door: ${name}`;
  }
  if (door.date === today) {
    return `Next door: ${name}, opens tonight`;
  }
  const tomorrow = at(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const when =
    door.date === tomorrow.toISOString().slice(0, 10)
      ? "tomorrow"
      : "the day it ships";
  return `Next door: ${name}, opens ${when}`;
}

export function doorByNumber(
  doors: readonly SeasonDoor[],
  number: number | null | undefined,
): SeasonDoor | null {
  return number == null
    ? null
    : (doors.find((door) => door.number === number) ?? null);
}

export function nextDoor(
  doors: readonly SeasonDoor[],
  door: SeasonDoor,
): SeasonDoor | null {
  return (
    doors.slice(doors.indexOf(door) + 1).find((next) => !next.weekend) ?? null
  );
}

/** Where a door's .ics lives: "Nudge me when it opens" and "Add to calendar". */
export function doorCalendarPath(door: Pick<SeasonDoor, "date">): string {
  return `${RELEASES_PATH}/door.ics?date=${door.date}`;
}

function icsText(value: string): string {
  return value.replace(/[\\;,]/gu, (match) => `\\${match}`);
}

/** An all-day event for the day a door opens, or null for a date with no door or a weekend. */
export function doorCalendar(
  date: string,
  stamp: Date = new Date(),
): string | null {
  if (!seasonDoorDates().includes(date) || isWeekend(date)) {
    return null;
  }
  const number = doorNumber(date);
  const next = at(date);
  next.setUTCDate(next.getUTCDate() + 1);
  const compact = (iso: string) => iso.slice(0, 10).replaceAll("-", "");
  const last = date === SEASON_LAST_DOOR;
  const summary = last
    ? "Buffalo Projects: the last door, Tuesday nights are back"
    : `Buffalo Projects: Door ${number} opens`;
  const url = `${PUBLIC_SITE_URL}${RELEASES_PATH}?door=${number}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Buffalo Projects//Season's Launchings//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:season-door-${date}@buffaloprojects.com`,
    `DTSTAMP:${stamp.toISOString().replace(/[-:]/gu, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(next.toISOString())}`,
    `SUMMARY:${icsText(summary)}`,
    `DESCRIPTION:${icsText(`What's behind the door, once it ships: ${url}`)}`,
    `URL:${url}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export interface WeeklyDoor {
  date: string;
  label: string;
  state: "opened" | "first" | "sealed";
}

/** Seven weekly doors from the newest one already open, as on the pass. */
export function weeklyDoors(today: string): WeeklyDoor[] {
  const start = at(SEASON_LAST_DOOR);
  while (true) {
    const following = new Date(start);
    following.setUTCDate(following.getUTCDate() + 7);
    if (following.toISOString().slice(0, 10) > today) {
      break;
    }
    start.setTime(following.getTime());
  }
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(start);
    day.setUTCDate(day.getUTCDate() + index * 7);
    const date = day.toISOString().slice(0, 10);
    return {
      date,
      label: format(date, { month: "short", day: "numeric" }),
      state: index === 0 ? "opened" : index === 1 ? "first" : "sealed",
    };
  });
}

export { SEASON_LAST_DOOR };
