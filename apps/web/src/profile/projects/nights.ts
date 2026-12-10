import { z } from "zod";

import { parseTime, timeValue } from "@/profile/offeringInput";
import { addDays, buffaloEpoch, todayIso } from "@/time/buffaloDate";

/*
 * A night on the canvas before it is sent: the words typed in the bar read
 * into a name, a day, a time and a place, kept in this browser until its host
 * sends it for review. Nothing here is public; sending goes through the same
 * request every host makes (/api/events/host, ADR 0008).
 */

export const SPOT_MINUTES = [3, 5, 10] as const;

export const nightDraftSchema = z.object({
  id: z.string(),
  title: z.string().max(160),
  description: z.string().max(2000),
  /** YYYY-MM-DD in Buffalo, or "" until picked. */
  day: z.string(),
  /** "19:00" in Buffalo, or "" until picked. */
  time: z.string(),
  place: z.string().max(160),
  slotMinutes: z.number().int().min(1).max(30),
  hostName: z.string().max(80),
  projectId: z.string().nullable(),
});
export type NightDraft = z.infer<typeof nightDraftSchema>;

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];
const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

const TIME =
  /\b(?:at\s+)?(noon|\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)|\d{1,2}:\d{2})(?=\s|$|[,.])/iu;
const RELATIVE = /\b(today|tonight|tomorrow)\b/iu;
const WEEKDAY =
  /\b(?:on\s+|this\s+|next\s+)?(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(?:day|nesday|sday|rsday|urday)?\b\.?/iu;
const MONTH_DAY =
  /\b(?:on\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b/iu;
const SLASH_DAY = /\b(?:on\s+)?(\d{1,2})\/(\d{1,2})\b/u;
const PLACE = /\s(?:at|@)\s+(.+)$/iu;

function weekdayIndex(word: string): number {
  return WEEKDAYS.findIndex((day) => day.startsWith(word.toLowerCase()));
}

/** The next date on or after today that is this month and day. */
function nextMonthDay(today: string, month: number, day: number): string {
  const year = Number(today.slice(0, 4));
  const pad = (value: number) => String(value).padStart(2, "0");
  const thisYear = `${year}-${pad(month)}-${pad(day)}`;
  return thisYear >= today ? thisYear : `${year + 1}-${pad(month)}-${pad(day)}`;
}

/**
 * "Demo night Thu 7pm at 469 Franklin" as a night: a name, a day, a time and
 * a place. Null unless it says both a day and a time, so an idea for a
 * project ("a 7pm reminder app") stays an idea.
 */
export function parseNight(
  said: string,
  today: string = todayIso(),
): Pick<NightDraft, "title" | "day" | "time" | "place"> | null {
  let rest = ` ${said.trim()} `;
  const timeMatch = TIME.exec(rest);
  const clock = timeMatch?.[1] ? parseTime(timeMatch[1]) : null;
  if (!timeMatch || !clock) {
    return null;
  }
  rest = rest.replace(timeMatch[0], " ");

  let day: string | null = null;
  const relative = RELATIVE.exec(rest);
  const weekday = WEEKDAY.exec(rest);
  const monthDay = MONTH_DAY.exec(rest);
  const slash = SLASH_DAY.exec(rest);
  if (relative?.[1]) {
    day = relative[1].toLowerCase() === "tomorrow" ? addDays(today, 1) : today;
    rest = rest.replace(relative[0], " ");
  } else if (monthDay?.[1] && monthDay[2]) {
    const month = MONTHS.indexOf(monthDay[1].slice(0, 3).toLowerCase()) + 1;
    day = nextMonthDay(today, month, Number(monthDay[2]));
    rest = rest.replace(monthDay[0], " ");
  } else if (slash?.[1] && slash[2] && Number(slash[1]) <= 12) {
    day = nextMonthDay(today, Number(slash[1]), Number(slash[2]));
    rest = rest.replace(slash[0], " ");
  } else if (weekday?.[1]) {
    const target = weekdayIndex(weekday[1]);
    const from = new Date(`${today}T12:00:00Z`).getUTCDay();
    day = addDays(today, (target - from + 7) % 7);
    rest = rest.replace(weekday[0], " ");
  }
  if (!day) {
    return null;
  }

  rest = rest.replace(/\s+/gu, " ");
  const place = PLACE.exec(rest.trimEnd());
  const where = place?.[1]?.trim() ?? "";
  if (place) {
    rest = rest.slice(0, place.index);
  }
  const title = rest
    .replace(/^\s*(?:host(?:ing)?|throw(?:ing)?)\s+(?:a\s+)?/iu, "")
    .replace(/\s+(?:on|at|@|,|·|-)\s*$/iu, "")
    .replace(/\s+/gu, " ")
    .trim();
  return {
    title: title ? title[0]!.toUpperCase() + title.slice(1) : "",
    day,
    time: timeValue(clock),
    place: where.replace(/[.,]$/u, ""),
  };
}

/** The draft's start as an instant, or null until it has a day and a time. */
export function draftStartsAt(draft: Pick<NightDraft, "day" | "time">) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/u.test(draft.day) ||
    !/^\d{2}:\d{2}$/u.test(draft.time)
  ) {
    return null;
  }
  return new Date(buffaloEpoch(draft.day, draft.time)).toISOString();
}

/** What a draft still needs before it can be sent, in the host's words. */
export function draftMissing(draft: NightDraft): string | null {
  return !draft.title.trim()
    ? "Name the night."
    : !draftStartsAt(draft)
      ? "Pick a day and a time."
      : !draft.place.trim()
        ? "Say where it happens."
        : !draft.description.trim()
          ? "Say what happens, in a line."
          : !draft.hostName.trim()
            ? "Say whose name hosts it."
            : null;
}

export function blankNight(id: string, hostName: string): NightDraft {
  return {
    id,
    title: "",
    description: "",
    day: "",
    time: "",
    place: "",
    slotMinutes: 5,
    hostName,
    projectId: null,
  };
}

const KEY = "projects.canvas.nights";
const storedSchema = z.array(nightDraftSchema).catch([]);

/** Drafts kept in this browser until they're sent; a convenience only. */
export function readDrafts(): NightDraft[] {
  try {
    return storedSchema.parse(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function saveDrafts(drafts: readonly NightDraft[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(drafts));
  } catch {
    // Private windows keep the draft only while the page is open.
  }
}
