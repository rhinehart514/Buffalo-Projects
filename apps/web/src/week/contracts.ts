import { z } from "zod";

import { WANTS } from "@/builders/wants";

// Your week (docs/product.md, 12/14): what is new for a signed-in person's
// saved searches since they last looked, what changed on what they saved,
// and the jobs they opened an apply link for. Firestore, server-owned and
// deleted with the account (everything sits under builders/{uid}):
//   builders/{uid}/weekHidden/{hash}        a row they said is not for them
//   builders/{uid}/applications/{hash}      an apply link they opened
//   builders/{uid}/privateContext/weekVisit their last look
//   builders/{uid}/privateContext/wants     what they want from Buffalo

/** A row of the week: one new posting or event a saved search matched. */
export const weekRowSchema = z.object({
  /** The row's own key: the map item, and the posting under it for a job. */
  key: z.string(),
  kind: z.enum(["job", "event"]),
  /** The map item a save holds: the employer's listing, or the event. */
  itemId: z.string(),
  /** The posting's id for a job; null for an event. */
  jobId: z.string().nullable(),
  title: z.string(),
  organization: z.string(),
  /** Place and pay as the source published them; empty when it is silent. */
  details: z.array(z.string()),
  path: z.string(),
  /** When Buffalo Projects first published it. */
  firstSeenAt: z.iso.datetime(),
});
export type WeekRow = z.infer<typeof weekRowSchema>;

export const weekSearchSchema = z.object({
  id: z.string(),
  query: z.string(),
  rows: z.array(weekRowSchema),
});
export type WeekSearch = z.infer<typeof weekSearchSchema>;

/** Something saved that its source has changed or taken down since. */
export const weekSavedChangeSchema = z.object({
  id: z.string(),
  kind: z.enum(["job", "event", "venue", "funding"]),
  title: z.string(),
  organization: z.string(),
  href: z.string(),
  /**
   * `gone`: the source no longer lists it; `changed`: what the save
   * remembers differs, in the words Saved shows (`changed`);
   * `unchecked`: it isn't listed here now and no source showed why.
   */
  change: z.enum(["gone", "changed", "unchecked"]),
  /** For `changed`, what differs: "new time", "closes sooner". */
  changed: z.array(z.string()).optional(),
  /** For `unchecked`, when its source last listed it; null when not known. */
  seenAt: z.string().nullable().optional(),
  /** The facts as they read when saved, and as they read now. */
  was: z.array(z.string()),
  now: z.array(z.string()),
});
export type WeekSavedChange = z.infer<typeof weekSavedChangeSchema>;

/** What the person said about an apply link they opened. */
export const APPLICATION_ANSWERS = [
  "opened",
  "applied",
  "not-applied",
] as const;

/**
 * What the posting's own listing says now, read from the jobs record:
 * `open` still listed, `closed` taken down, `reposted` taken down and listed
 * again, `pay-posted` pay appeared, `pay-changed` the posted pay moved,
 * `unchecked` its source couldn't be read, so nothing says it closed.
 */
export const POSTING_STATES = [
  "open",
  "closed",
  "reposted",
  "pay-posted",
  "pay-changed",
  "unchecked",
] as const;
export type PostingState = (typeof POSTING_STATES)[number];

/**
 * The person's own word on something they applied to. Only they set it; the
 * listing never does, and nothing here guesses what an employer decided.
 */
export const APPLICATION_MARKS = ["heard-back", "closed"] as const;
export type ApplicationMark = (typeof APPLICATION_MARKS)[number];

export const weekApplicationSchema = z.object({
  jobId: z.string(),
  title: z.string(),
  employer: z.string(),
  href: z.string(),
  openedAt: z.iso.datetime(),
  answer: z.enum(APPLICATION_ANSWERS),
  answeredAt: z.iso.datetime().nullable(),
  /** Their own mark; `closed` takes it off the Applied list. */
  mark: z.enum(APPLICATION_MARKS).nullable(),
  markedAt: z.iso.datetime().nullable(),
  posting: z.object({
    state: z.enum(POSTING_STATES),
    /** When the listing last changed state; null when it never has. */
    at: z.iso.datetime().nullable(),
    /** The pay the listing shows now; null when it shows none. */
    pay: z.string().nullable(),
    /** The site the listing was read from, as a host; null when unknown. */
    source: z.string().nullable(),
    /** For `changed`, what differs: "new time", "closes sooner". */
    changed: z.array(z.string()).optional(),
    /** For `unchecked`, when its source last listed it; null when not known. */
    seenAt: z.string().nullable().optional(),
    /** When that listing was last checked; null once it is no longer listed. */
    checkedAt: z.string().nullable(),
  }),
});
export type WeekApplication = z.infer<typeof weekApplicationSchema>;

export const weekViewSchema = z.object({
  /** The look this one compares against; null on a first look. */
  since: z.iso.datetime().nullable(),
  /** When the jobs were last checked at their sources. */
  checkedAt: z.string(),
  /** New matches across every saved search, one count a day, oldest first. */
  days: z.array(z.number().int().nonnegative()),
  searches: z.array(weekSearchSchema),
  savedChanges: z.array(weekSavedChangeSchema),
  applications: z.array(weekApplicationSchema),
  /** What they said they want from Buffalo; empty until they say. */
  wants: z.array(z.enum(WANTS)),
});
export type WeekView = z.infer<typeof weekViewSchema>;

const rowKey = z.string().min(1).max(400);
const jobId = z.string().min(1).max(400);

export const weekMutationSchema = z.discriminatedUnion("action", [
  /** Records this look; answers the look it compares against. */
  z.object({ action: z.literal("look") }),
  z.object({ action: z.literal("hide"), key: rowKey }),
  z.object({ action: z.literal("unhide"), key: rowKey }),
  /** An apply link opened; kept once, never resets an answer. */
  z.object({ action: z.literal("opened"), jobId }),
  z.object({
    action: z.literal("answer"),
    jobId,
    answer: z.enum(APPLICATION_ANSWERS),
  }),
  /** Their own mark on something they applied to; null takes it back. */
  z.object({
    action: z.literal("mark"),
    jobId,
    mark: z.enum(APPLICATION_MARKS).nullable(),
  }),
  z.object({ action: z.literal("forget"), jobId }),
  /** What they want from Buffalo, replacing what they said before. */
  z.object({
    action: z.literal("wants"),
    wants: z.array(z.enum(WANTS)).max(WANTS.length),
  }),
]);
export type WeekMutation = z.infer<typeof weekMutationSchema>;

export const weekLookSchema = z.object({
  since: z.iso.datetime().nullable(),
});
