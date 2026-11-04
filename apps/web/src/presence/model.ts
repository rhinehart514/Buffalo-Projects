// Showing up: one person's mark that they are going to one night of one
// Buffalo event, optionally bringing a project. The person owns the mark: they
// decide whether it is shown, and any tool they hold a key for can read and
// write it. Pure and client-safe; storage lives in store.ts.

import { z } from "zod";

export const presenceInputSchema = z.object({
  eventId: z.string().trim().min(1).max(200),
  /** The night, as YYYY-MM-DD in Buffalo time. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** owner/repo of a project from the person's Grid; null to bring none. */
  projectRepo: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/)
    .nullable()
    .default(null),
  /** Shown on the event page and in the public API, or counted only. */
  visible: z.boolean().default(true),
});

export type PresenceInput = z.infer<typeof presenceInputSchema>;

export const presenceMarkSchema = z.object({
  uid: z.string(),
  eventId: z.string(),
  date: z.string(),
  eventName: z.string(),
  eventPath: z.string(),
  host: z.string(),
  venue: z.string().nullable(),
  projectRepo: z.string().nullable(),
  projectTitle: z.string().nullable(),
  projectUrl: z.string().nullable(),
  visible: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PresenceMark = z.infer<typeof presenceMarkSchema>;

/** A project the person can bring: what is on their Grid. */
export interface BringableProject {
  repo: string;
  title: string;
  url: string | null;
}

/** What anyone may read about one person going: never an email or a uid. */
export interface PublicPresence {
  name: string;
  handle: string | null;
  avatarUrl: string | null;
  project: { title: string; url: string | null } | null;
}

export interface EventPresence {
  eventId: string;
  date: string;
  /** Everyone going, shown or not. */
  going: number;
  people: PublicPresence[];
}

/** "Thu, Nov 5" for a YYYY-MM-DD night. */
export function nightLabel(date: string, weekday = true): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: weekday ? "short" : undefined,
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function presenceId(uid: string, eventId: string, date: string): string {
  return `${uid}~${eventId.replace(/[^\w-]+/g, "-")}~${date}`;
}

export function upcoming(
  marks: readonly PresenceMark[],
  today: string,
): PresenceMark[] {
  return marks
    .filter((mark) => mark.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function past(
  marks: readonly PresenceMark[],
  today: string,
): PresenceMark[] {
  return marks
    .filter((mark) => mark.date < today)
    .sort((a, b) => b.date.localeCompare(a.date));
}

function icsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/([,;])/g, "\\$1");
}

/** Lines longer than 75 octets fold onto continuation lines (RFC 5545). */
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    parts.push(rest.slice(0, 74));
    rest = ` ${rest.slice(74)}`;
  }
  parts.push(rest);
  return parts.join("\r\n");
}

function nextDay(date: string): string {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10).replace(/-/g, "");
}

/** A subscribable calendar of the nights a person said they are going to. */
export function presenceCalendar(
  marks: readonly PresenceMark[],
  siteUrl: string,
  stamp: Date,
): string {
  const dtstamp = stamp
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const events = marks.map((mark) => {
    const url = `${siteUrl}${mark.eventPath}`;
    const description = [
      `Hosted by ${mark.host}.`,
      mark.projectTitle ? `Bringing ${mark.projectTitle}.` : null,
      "Check the time with the organizer before going.",
      url,
    ]
      .filter(Boolean)
      .join("\n");
    return [
      "BEGIN:VEVENT",
      `UID:${mark.eventId}~${mark.date}@buffaloprojects.com`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${mark.date.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${nextDay(mark.date)}`,
      `SUMMARY:${icsText(mark.eventName)}`,
      ...(mark.venue ? [`LOCATION:${icsText(mark.venue)}`] : []),
      `DESCRIPTION:${icsText(description)}`,
      `URL:${url}`,
      "END:VEVENT",
    ]
      .map(fold)
      .join("\r\n");
  });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Buffalo Projects//Showing up//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Going in Buffalo",
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
