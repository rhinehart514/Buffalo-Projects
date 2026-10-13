import { z } from "zod";

import { buffaloToday } from "@/incubator/weeklyNight";

/**
 * The ship log: one thing a week, posted by anyone, shown on Tuesday night.
 * Entries publish immediately; setting `hidden: true` on a document in the
 * Firestore console takes one down.
 */
export const SHIP_LOG_COLLECTION = "shipLog";
export const SHIP_LOG_LIMIT = 300;

export const WHAT_MAX = 140;
export const NAME_MAX = 60;
export const LINK_MAX = 300;

export interface Ship {
  readonly id: string;
  readonly what: string;
  readonly name: string | null;
  readonly link: string | null;
  /** The Tuesday this ship is shown on, YYYY-MM-DD. */
  readonly week: string;
  readonly createdAt: string;
}

/** Accepts "example.com" as well as full URLs; only http(s) survives. */
export function normalizeLink(raw: string): string | null {
  const value = raw.trim();
  if (!value) {
    return null;
  }
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`,
    );
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    if (!url.hostname.includes(".")) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

/** "collegeclassreviews.com" for display. */
export function linkLabel(link: string): string {
  try {
    const url = new URL(link);
    const host = url.hostname.replace(/^www\./, "");
    const path = url.pathname === "/" ? "" : url.pathname.replace(/\/$/, "");
    return `${host}${path}`;
  } catch {
    return link;
  }
}

/** The Tuesday on or after `today`: a ship posted Wednesday shows next week. */
export function shipWeek(today: string = buffaloToday()): string {
  const date = new Date(`${today}T12:00:00Z`);
  const daysToTuesday = (2 - date.getUTCDay() + 7) % 7;
  date.setUTCDate(date.getUTCDate() + daysToTuesday);
  return date.toISOString().slice(0, 10);
}

const oneLine = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\s+/g, " ").trim())
    .pipe(z.string().max(max));

export const shipSubmissionSchema = z
  .object({
    what: oneLine(WHAT_MAX).pipe(z.string().min(2)),
    name: oneLine(NAME_MAX).optional().default(""),
    link: z.string().max(LINK_MAX).optional().default(""),
    // Honeypot: people never see it, so anything here is a bot.
    website: z.string().max(500).optional().default(""),
  })
  .strict();

export type ShipSubmission = z.output<typeof shipSubmissionSchema>;

export const storedShipSchema = z.object({
  what: z.string(),
  name: z.string().nullable().optional(),
  link: z.string().nullable().optional(),
  week: z.string(),
  createdAt: z.string(),
  hidden: z.boolean().optional(),
});

export type StoredShip = z.output<typeof storedShipSchema>;

/** A stored document as a public Ship, or null if it has been hidden. */
export function toShip(id: string, stored: StoredShip): Ship | null {
  if (stored.hidden) {
    return null;
  }
  const { what, name, link, week, createdAt } = stored;
  return { id, what, name: name ?? null, link: link ?? null, week, createdAt };
}

export interface ShipWeek {
  readonly week: string;
  readonly ships: readonly Ship[];
}

/** Newest week first, newest ship first within each week. */
export function groupByWeek(ships: readonly Ship[]): ShipWeek[] {
  const weeks = new Map<string, Ship[]>();
  for (const ship of [...ships].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )) {
    const list = weeks.get(ship.week) ?? [];
    list.push(ship);
    weeks.set(ship.week, list);
  }
  return [...weeks.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([week, list]) => ({ week, ships: list }));
}
