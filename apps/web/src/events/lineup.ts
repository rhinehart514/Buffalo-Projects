import { createHash, randomBytes } from "node:crypto";

import { z } from "zod";

/**
 * A native event's lineup: people take a spot on the event's own page with a
 * name and, if they like, a link to what they're bringing. The host orders
 * the spots and moves "now" through them during the night; the same list is
 * the sign-up sheet, the run of show and the stage screen.
 *
 * The order is a queue, not a clock: each spot's time is an estimate from the
 * start and the slot length, so a host can reorder without breaking promises.
 */

export const MAX_LINEUP_ENTRIES = 60;
/** Late sign-ups are fine; a night that ended stops taking them. */
const OPEN_AFTER_START_WITHOUT_END_MS = 6 * 60 * 60 * 1000;

export interface LineupEntry {
  readonly id: string;
  readonly name: string;
  readonly link: string | null;
  readonly tokenHash: string;
  readonly createdAt: string;
  /**
   * The Project that took this spot from its owner's canvas, so its room can
   * show the spot. Never public: the lineup shows only the name and link.
   */
  readonly projectId?: string | null;
}

export interface Lineup {
  readonly entries: readonly LineupEntry[];
  /** The spot happening now, set by the host. */
  readonly nowId: string | null;
  /** The host moved past the last spot. */
  readonly done: boolean;
}

export const EMPTY_LINEUP: Lineup = { entries: [], nowId: null, done: false };

/** What makes an event native, read from its Organization's record. */
export interface LineupEvent {
  /** Who may run the lineup: a Team for an Organization, or one person. */
  readonly host:
    | { readonly kind: "organization"; readonly organizationId: string }
    | { readonly kind: "person"; readonly uid: string };
  readonly slotMinutes: number;
  readonly startsAt: number;
  readonly endsAt: number | null;
}

export const storedLineupSchema = z.object({
  entries: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        link: z.string().nullable(),
        tokenHash: z.string(),
        createdAt: z.string(),
        projectId: z.string().nullable().optional(),
      }),
    )
    .default([]),
  nowId: z.string().nullable().default(null),
  done: z.boolean().default(false),
});

/** Letters, marks, digits, spaces and the punctuation names use. */
const NAME_PATTERN = /^[\p{L}\p{M}\p{N} .,'’&()-]+$/u;

const nameSchema = z
  .string()
  .transform((name) => name.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1).max(60).regex(NAME_PATTERN));

/** "github.com/me/thing" is a link too; only http(s), never credentials. */
const linkSchema = z
  .string()
  .trim()
  .max(300)
  .transform((value, context) => {
    if (!value) {
      return null;
    }
    const candidate = /^[a-z][a-z0-9+.-]*:/iu.test(value)
      ? value
      : `https://${value}`;
    try {
      const url = new URL(candidate);
      if (
        !["http:", "https:"].includes(url.protocol) ||
        url.username ||
        url.password ||
        !url.hostname.includes(".")
      ) {
        throw new Error("unsafe");
      }
      return url.toString();
    } catch {
      context.addIssue({ code: "custom", message: "link" });
      return z.NEVER;
    }
  });

export const takeSpotSchema = z
  .object({
    name: nameSchema,
    link: linkSchema.optional(),
    /** Hidden field: people leave it empty, bots fill it. */
    website: z.string().max(500),
    /**
     * Taken from a project on its owner's canvas: the spot carries that
     * Project's own name and link, read on the server, never what was typed.
     */
    projectId: z
      .string()
      .regex(/^[A-Za-z0-9_-]{1,128}$/u)
      .optional(),
  })
  .strict();

export const giveBackSchema = z
  .object({
    id: z.string().regex(/^[a-f0-9]{12}$/),
    token: z.string().regex(/^[a-f0-9]{32}$/),
  })
  .strict();

export const hostCommandSchema = z.discriminatedUnion("op", [
  z
    .object({
      op: z.literal("move"),
      id: z.string(),
      to: z.number().int().min(0),
    })
    .strict(),
  z.object({ op: z.literal("next") }).strict(),
  z.object({ op: z.literal("previous") }).strict(),
  z.object({ op: z.literal("remove"), id: z.string() }).strict(),
]);
export type HostCommand = z.infer<typeof hostCommandSchema>;

export function hashLineupToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function newSpot(): { id: string; token: string } {
  return {
    id: randomBytes(6).toString("hex"),
    token: randomBytes(16).toString("hex"),
  };
}

/** Whether people can still take or give back a spot. */
export function lineupOpen(event: LineupEvent, now: number): boolean {
  const closesAt =
    event.endsAt ?? event.startsAt + OPEN_AFTER_START_WITHOUT_END_MS;
  return now < closesAt;
}

/** Remove one entry; "now" moves on to whoever was next. */
function without(lineup: Lineup, id: string): Lineup {
  const index = lineup.entries.findIndex((entry) => entry.id === id);
  if (index < 0) {
    return lineup;
  }
  const entries = lineup.entries.filter((entry) => entry.id !== id);
  if (lineup.nowId !== id) {
    return { ...lineup, entries };
  }
  const following = entries[index] ?? null;
  return {
    entries,
    nowId: following?.id ?? null,
    done: following === null && entries.length > 0,
  };
}

export function giveBack(lineup: Lineup, id: string): Lineup {
  return without(lineup, id);
}

export function applyHostCommand(lineup: Lineup, command: HostCommand): Lineup {
  const { entries } = lineup;
  const current = entries.findIndex((entry) => entry.id === lineup.nowId);
  switch (command.op) {
    case "move": {
      const from = entries.findIndex((entry) => entry.id === command.id);
      if (from < 0) {
        return lineup;
      }
      const moved = entries.filter((entry) => entry.id !== command.id);
      const to = Math.min(command.to, moved.length);
      // SAFETY: `from` was found above, so the entry exists.
      moved.splice(to, 0, entries[from]!);
      return { ...lineup, entries: moved };
    }
    case "next": {
      if (lineup.done) {
        return lineup;
      }
      const next = entries[current + 1];
      return next
        ? { ...lineup, nowId: next.id, done: false }
        : { ...lineup, nowId: null, done: entries.length > 0 };
    }
    case "previous": {
      if (lineup.done) {
        const last = entries.at(-1);
        return { ...lineup, nowId: last?.id ?? null, done: false };
      }
      const previous = current > 0 ? entries[current - 1] : undefined;
      return { ...lineup, nowId: previous?.id ?? null };
    }
    case "remove":
      return without(lineup, command.id);
  }
}

/** "6:12 PM" in Buffalo time. */
export function lineupTimeLabel(epoch: number): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  })
    .format(epoch)
    .replace(/[\u202f\u00a0]/gu, " ");
}

export interface PublicLineupEntry {
  readonly id: string;
  readonly name: string;
  readonly link: string | null;
  /** "6:12 PM": the start plus the spots before it. An estimate. */
  readonly about: string;
}

export interface PublicLineup {
  readonly entries: readonly PublicLineupEntry[];
  readonly nowId: string | null;
  readonly done: boolean;
  readonly open: boolean;
  readonly full: boolean;
  readonly slotMinutes: number;
  readonly canHost: boolean;
}

export function publicLineup(
  lineup: Lineup,
  event: LineupEvent,
  now: number,
  canHost: boolean,
): PublicLineup {
  const slot = event.slotMinutes * 60_000;
  return {
    entries: lineup.entries.map((entry, position) => ({
      id: entry.id,
      name: entry.name,
      link: entry.link,
      about: lineupTimeLabel(event.startsAt + position * slot),
    })),
    nowId: lineup.nowId,
    done: lineup.done,
    open: lineupOpen(event, now),
    full: lineup.entries.length >= MAX_LINEUP_ENTRIES,
    slotMinutes: event.slotMinutes,
    canHost,
  };
}
