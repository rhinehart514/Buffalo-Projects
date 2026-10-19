import { z } from "zod";

import { buffaloToday } from "@/incubator/weeklyNight";

/**
 * The ship log: one thing a week, posted by anyone, shown on Tuesday night.
 * Entries publish immediately; setting `hidden: true` on a document in the
 * Firestore console takes one down.
 */
export const SHIP_LOG_COLLECTION = "shipLog";
export const SHIP_LOG_LIMIT = 300;
/** Feedback lives in one flat collection so the page reads it in one query. */
export const SHIP_FEEDBACK_COLLECTION = "shipFeedback";
export const SHIP_FEEDBACK_LIMIT = 1500;

export const WHAT_MAX = 140;
export const ASK_MAX = 140;
export const NAME_MAX = 60;
export const LINK_MAX = 300;
export const FEEDBACK_MAX = 280;

/**
 * The signed-in Builder who put a ship on their profile. Only the public
 * handle and name leave the server; the uid stays in storage.
 */
export interface ShipAuthor {
  readonly handle: string;
  readonly name: string;
}

/** One reply to a ship. Shipping deserves feedback. */
export interface Feedback {
  readonly id: string;
  readonly shipId: string;
  readonly text: string;
  readonly name: string | null;
  readonly createdAt: string;
}

export interface Ship {
  readonly id: string;
  readonly what: string;
  /** What the shipper wants feedback on, if they said. */
  readonly ask: string | null;
  readonly name: string | null;
  readonly link: string | null;
  /** Set only when the shipper asked for it to show on their profile. */
  readonly author: ShipAuthor | null;
  /** The Tuesday this ship is shown on, YYYY-MM-DD. */
  readonly week: string;
  readonly createdAt: string;
  /** Oldest first, so a thread reads top to bottom. */
  readonly feedback: readonly Feedback[];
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
    ask: oneLine(ASK_MAX).optional().default(""),
    name: oneLine(NAME_MAX).optional().default(""),
    link: z.string().max(LINK_MAX).optional().default(""),
    // Opt-in only: a ship never lands on a profile unless the shipper asks.
    onProfile: z.boolean().optional().default(false),
    // Honeypot: people never see it, so anything here is a bot.
    website: z.string().max(500).optional().default(""),
  })
  .strict();

export type ShipSubmission = z.output<typeof shipSubmissionSchema>;

export const feedbackSubmissionSchema = z
  .object({
    shipId: z
      .string()
      .min(1)
      .max(64)
      .regex(/^[\w-]+$/),
    text: oneLine(FEEDBACK_MAX).pipe(z.string().min(2)),
    name: oneLine(NAME_MAX).optional().default(""),
    website: z.string().max(500).optional().default(""),
  })
  .strict();

export type FeedbackSubmission = z.output<typeof feedbackSubmissionSchema>;

export const storedFeedbackSchema = z.object({
  shipId: z.string(),
  text: z.string(),
  name: z.string().nullable().optional(),
  createdAt: z.string(),
  hidden: z.boolean().optional(),
});

export type StoredFeedback = z.output<typeof storedFeedbackSchema>;

/** A stored reply as public Feedback, or null if it has been hidden. */
export function toFeedback(
  id: string,
  stored: StoredFeedback,
): Feedback | null {
  if (stored.hidden) {
    return null;
  }
  const { shipId, text, name, createdAt } = stored;
  return { id, shipId, text, name: name ?? null, createdAt };
}

export const storedShipSchema = z.object({
  what: z.string(),
  ask: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  link: z.string().nullable().optional(),
  week: z.string(),
  createdAt: z.string(),
  hidden: z.boolean().optional(),
  ownerId: z.string().nullable().optional(),
  authorHandle: z.string().nullable().optional(),
  authorName: z.string().nullable().optional(),
});

export type StoredShip = z.output<typeof storedShipSchema>;

/** A stored document as a public Ship, or null if it has been hidden. */
export function toShip(id: string, stored: StoredShip): Ship | null {
  if (stored.hidden) {
    return null;
  }
  const { what, ask, name, link, week, createdAt } = stored;
  const author =
    stored.ownerId && stored.authorHandle && stored.authorName
      ? { handle: stored.authorHandle, name: stored.authorName }
      : null;
  return {
    id,
    what,
    ask: ask ?? null,
    name: author ? author.name : (name ?? null),
    link: link ?? null,
    author,
    week,
    createdAt,
    feedback: [],
  };
}

/** Hangs each reply on its ship, oldest first; replies to unknown ships drop. */
export function attachFeedback(
  ships: readonly Ship[],
  feedback: readonly Feedback[],
): Ship[] {
  const byShip = new Map<string, Feedback[]>();
  for (const reply of [...feedback].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  )) {
    const list = byShip.get(reply.shipId) ?? [];
    list.push(reply);
    byShip.set(reply.shipId, list);
  }
  return ships.map((ship) => ({
    ...ship,
    feedback: byShip.get(ship.id) ?? [],
  }));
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

/** A ship as its author's profile shows it: no names, no reply text. */
export interface ProfileShip {
  readonly id: string;
  readonly what: string;
  readonly ask: string | null;
  readonly link: string | null;
  readonly week: string;
  readonly feedbackCount: number;
}

export function toProfileShip(ship: Ship): ProfileShip {
  return {
    id: ship.id,
    what: ship.what,
    ask: ship.ask,
    link: ship.link,
    week: ship.week,
    feedbackCount: ship.feedback.length,
  };
}

/**
 * Rechecks every profile ship's author at read time. A ship keeps its author
 * only while that Builder's profile is still public, and shows their current
 * handle and name, so a stale handle never links to someone else's page.
 * When the owner went private, left, or can't be checked, the ship stays up
 * but loses the name and link that would point back at them.
 */
export function withCurrentAuthors(
  ships: readonly Ship[],
  ownerOf: ReadonlyMap<string, string>,
  publicAuthors: ReadonlyMap<string, ShipAuthor>,
): Ship[] {
  return ships.map((ship) => {
    const ownerId = ownerOf.get(ship.id);
    if (!ownerId) {
      return ship;
    }
    const author = publicAuthors.get(ownerId) ?? null;
    return { ...ship, author, name: author ? author.name : null };
  });
}
