import { z } from "zod";

/*
 * A night's poster: what it says is the night's own facts (its name, when,
 * where, the lineup's spot length) and nothing else. The same words head the
 * frame on the canvas, the story image and the calendar file.
 */

/**
 * HAER NY-239-1: the grain elevators on the Buffalo River, 1990, Library of
 * Congress, public domain. A place photo keeps its credit in view (12/1).
 */
export const SILO_PHOTO = {
  src: "/images/beta/haer-ny-239-1.jpg",
  credit: "Buffalo grain elevators, 1990 · HAER NY-239-1",
  source: "Library of Congress · public domain",
  href: "https://www.loc.gov/pictures/item/ny1667.photos.350072p",
} as const;

export const nightFactsSchema = z
  .object({
    title: z.string().trim().min(1).max(160),
    startsAt: z.iso.datetime({ offset: true }),
    venue: z.string().trim().min(1).max(160),
    /** Null when people sign up somewhere else. */
    slotMinutes: z.number().int().min(1).max(30).nullable(),
    /** Set once the night is approved: its public page. */
    eventId: z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,128}$/u)
      .nullable(),
  })
  .strict();
export type NightFacts = z.infer<typeof nightFactsSchema>;

const ZONE = "America/New_York";

/** "THU DEC 17 · 7 PM", or "· 7:30 PM" off the hour. */
export function posterWhen(startsAt: string): string {
  const at = new Date(startsAt);
  if (Number.isNaN(at.getTime())) {
    return "";
  }
  const day = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: ZONE,
  })
    .format(at)
    .replace(",", "");
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: ZONE,
  }).formatToParts(at);
  const part = (type: string) =>
    parts.find((each) => each.type === type)?.value ?? "";
  const minute = part("minute");
  const time = `${part("hour")}${minute === "00" ? "" : `:${minute}`} ${part("dayPeriod")}`;
  return `${day} · ${time}`.toUpperCase();
}

/** "7:05": each spot's time from the start, without AM/PM. */
export function spotClock(startsAt: string, index: number, slot: number) {
  const at = Date.parse(startsAt) + index * slot * 60_000;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: ZONE,
  })
    .format(at)
    .replace(/\s?[AP]M$/u, "");
}

/** A project's name, made to fit the lineup's name rules. */
export function lineupName(name: string): string {
  return (
    name
      .replace(/[^\p{L}\p{M}\p{N} .,'’&()-]+/gu, " ")
      .replace(/\s+/gu, " ")
      .trim()
      .slice(0, 60)
      .trim() || "A project"
  );
}
