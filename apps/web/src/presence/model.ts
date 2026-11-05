import { z } from "zod";

import { addDays } from "@/time/buffaloDate";
import {
  escapeCalendarText as icsText,
  foldPresenceCalendarLine as fold,
} from "@/time/calendar";
// Showing up: one person's mark that they are going to one night of one
// Buffalo event, optionally bringing a project. The person owns the mark: they
// decide whether it is shown, and any tool they hold a key for can read and
// write it. Pure and client-safe; storage lives in store.ts.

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

export const bringableProjectSchema = z.object({
  repo: z.string(),
  title: z.string(),
  url: z.string().nullable(),
});
export type BringableProject = z.infer<typeof bringableProjectSchema>;

export const publicPresenceSchema = z.object({
  name: z.string(),
  handle: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  project: z
    .object({ title: z.string(), url: z.string().nullable() })
    .nullable(),
});
export type PublicPresence = z.infer<typeof publicPresenceSchema>;

export const eventPresenceSchema = z.object({
  eventId: z.string(),
  date: z.string(),
  going: z.number(),
  people: z.array(publicPresenceSchema),
});
export type EventPresence = z.infer<typeof eventPresenceSchema>;

export const presenceNightsSchema = z.object({
  upcoming: z.array(presenceMarkSchema),
  past: z.array(presenceMarkSchema),
});
export const presenceOwnerSchema = presenceNightsSchema.extend({
  projects: z.array(bringableProjectSchema),
});
export const removePresenceSchema = presenceInputSchema.pick({
  eventId: true,
  date: true,
});
export const presenceCalendarLinksSchema = z.object({
  url: z.string(),
  webcal: z.string(),
  google: z.string(),
});
export type PresenceCalendarLinks = z.infer<typeof presenceCalendarLinksSchema>;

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
      `DTEND;VALUE=DATE:${addDays(mark.date, 1).replace(/-/g, "")}`,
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
