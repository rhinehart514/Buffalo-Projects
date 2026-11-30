// Waitlist: the line for the profiles and organizations beta. What is stored,
// what each route takes and returns. Client-safe; the store is server-only.

import { z } from "zod";

/** How long a sentence about what someone is making may be. */
export const MAKING_SENTENCE_MAX = 280;
/** How long a link to what someone is making may be. */
export const MAKING_LINK_MAX = 500;
/** How long an organization's name may be. */
export const ORGANIZATION_MAX = 160;
/** The public count appears only once at least this many people are waiting. */
export const PUBLIC_COUNT_MIN = 25;
/** The most entries one admin request may admit or undo. */
export const ADMIT_BATCH_MAX = 100;

/**
 * Where a person came from. The first three are what a person joining says
 * (the film, someone's shared link, or straight to the site); the last two are
 * written only for people who were here before the waitlist opened.
 */
export const waitlistSourceSchema = z.enum([
  "film",
  "shared-link",
  "direct",
  "early-access",
  "existing-account",
]);
export type WaitlistSource = z.infer<typeof waitlistSourceSchema>;

/** The sources a person may say when they join. */
export const joinSourceSchema = z.enum(["film", "shared-link", "direct"]);
export type JoinSource = z.infer<typeof joinSourceSchema>;

/**
 * Someone who had an account or asked for early access before the waitlist
 * opened. They go to the front, in the order they first arrived.
 */
export const priorSchema = z.object({
  kind: z.enum(["account", "early-access"]),
  /** When the account was made or early access was asked for. */
  since: z.string(),
});
export type Prior = z.infer<typeof priorSchema>;

/** One stored entry: `waitlistEntries/{sha256("waitlist:" + email)}`. */
export const waitlistEntrySchema = z.object({
  id: z.string(),
  /** Lowercased. */
  email: z.string(),
  /** The account, once the person has signed in. Null for a seeded early-access request. */
  uid: z.string().nullable(),
  joinedAt: z.string(),
  source: waitlistSourceSchema,
  prior: priorSchema.nullable(),
  /** A link to what they are making (site, GitHub, shop, video). */
  makingLink: z.string().nullable(),
  /** What they are making, in their words. */
  makingSentence: z.string().nullable(),
  /** "Nothing yet. I want to start." */
  startingFresh: z.boolean(),
  /** The organization they said they are with. */
  organization: z.string().nullable(),
  /** When they first put a project on their waiting profile. Null until they do. */
  projectAt: z.string().nullable(),
  admittedAt: z.string().nullable(),
  /** The admin who let them in (email, or uid when the admin has no email). */
  admittedBy: z.string().nullable(),
  /** When they took themselves out of the line. */
  removedAt: z.string().nullable(),
  updatedAt: z.string(),
  /**
   * When the "you're in" email was claimed for this person (notices.ts). Set
   * once, before sending, so an admission undone and made again never sends
   * it twice. Absent on entries written before the emails existed.
   */
  noticeAdmittedAt: z.string().nullish(),
});
export type WaitlistEntry = z.infer<typeof waitlistEntrySchema>;

export type WaitlistStatus = "waiting" | "admitted" | "removed";

/** PATCH /api/waitlist: the answer to "What are you making?", replaced whole. */
export const makingInputSchema = z
  .object({
    link: z
      .string()
      .max(MAKING_LINK_MAX * 2)
      .nullish(),
    sentence: z
      .string()
      .max(MAKING_SENTENCE_MAX * 2)
      .nullish(),
    startingFresh: z.boolean().default(false),
    organization: z
      .string()
      .max(ORGANIZATION_MAX * 2)
      .nullish(),
  })
  .strict();
export type MakingInput = z.input<typeof makingInputSchema>;

/** The answer after the rules cleaned it. */
export interface Making {
  readonly makingLink: string | null;
  readonly makingSentence: string | null;
  readonly startingFresh: boolean;
  readonly organization: string | null;
}

/** POST /api/waitlist */
export const joinInputSchema = z
  .object({ source: joinSourceSchema.default("direct") })
  .strict();

/** The longest room code anyone types. */
export const BETA_CODE_MAX = 64;

/** POST /api/waitlist/code: get in with a room code. */
export const codeInputSchema = z
  .object({
    code: z.string().trim().min(1).max(BETA_CODE_MAX),
    source: joinSourceSchema.default("direct"),
  })
  .strict();

/** What the person sees of their own entry. `place` is shown only to them. */
export const myWaitlistViewSchema = z.object({
  status: z.enum(["waiting", "admitted", "removed"]),
  /** 1 is next. Null unless waiting. */
  place: z.number().int().positive().nullable(),
  joinedAt: z.string(),
  makingLink: z.string().nullable(),
  makingSentence: z.string().nullable(),
  startingFresh: z.boolean(),
  organization: z.string().nullable(),
  hasProject: z.boolean(),
  admittedAt: z.string().nullable(),
});
export type MyWaitlistView = z.infer<typeof myWaitlistViewSchema>;

/** GET /api/waitlist. `entry` is null when the person is not in the line. */
export const myWaitlistResponseSchema = z.object({
  entry: myWaitlistViewSchema.nullable(),
});

/** GET /api/waitlist/count. Null below PUBLIC_COUNT_MIN. */
export const publicCountResponseSchema = z.object({
  count: z.number().int().nonnegative().nullable(),
});

/** One row of the admin view: everything the owner decides on. */
export const adminWaitlistRowSchema = z.object({
  id: z.string(),
  email: z.string(),
  uid: z.string().nullable(),
  status: z.enum(["waiting", "admitted", "removed"]),
  /** Null unless waiting. */
  place: z.number().int().positive().nullable(),
  joinedAt: z.string(),
  source: waitlistSourceSchema,
  prior: priorSchema.nullable(),
  makingLink: z.string().nullable(),
  makingSentence: z.string().nullable(),
  startingFresh: z.boolean(),
  organization: z.string().nullable(),
  hasProject: z.boolean(),
  projectAt: z.string().nullable(),
  admittedAt: z.string().nullable(),
  admittedBy: z.string().nullable(),
  /** Already let in by the PROFILES_BETA_EMAILS or ADMIN_EMAILS list. */
  listed: z.boolean(),
});
export type AdminWaitlistRow = z.infer<typeof adminWaitlistRowSchema>;

/** GET /api/admin/waitlist */
export const adminWaitlistResponseSchema = z.object({
  /** Waiting, in order: place 1 first. */
  line: z.array(adminWaitlistRowSchema),
  /** Let in from the waitlist, most recent first. */
  admitted: z.array(adminWaitlistRowSchema),
  counts: z.object({
    waiting: z.number().int().nonnegative(),
    admitted: z.number().int().nonnegative(),
    removed: z.number().int().nonnegative(),
  }),
});
export type AdminWaitlistResponse = z.infer<typeof adminWaitlistResponseSchema>;

/** POST /api/admin/waitlist: let people in, or take an admission back. */
export const adminActionInputSchema = z
  .object({
    action: z.enum(["admit", "undo"]),
    ids: z
      .array(z.string().regex(/^[a-f0-9]{64}$/u))
      .min(1)
      .max(ADMIT_BATCH_MAX),
  })
  .strict();

/** The ids that changed, and the ones that did not (missing, removed, or already so). */
export const adminActionResponseSchema = z.object({
  changed: z.array(z.string()),
  skipped: z.array(z.string()),
});

/** GET /api/account/beta */
export const betaAdmissionResponseSchema = z.object({
  admitted: z.boolean(),
  /** In the line and not yet let in. */
  waiting: z.boolean().default(false),
  /** The person's place when waiting, else null. */
  place: z.number().int().positive().nullable().default(null),
});
export type BetaAdmission = z.infer<typeof betaAdmissionResponseSchema>;

/**
 * POST /api/admin/waitlist/prior: put the people who were here before the
 * waitlist opened at the front of the line. Without `confirm` it only counts;
 * with `confirm: true` it writes. It never sends anything to anyone.
 */
export const priorSeedInputSchema = z
  .object({ confirm: z.boolean().default(false) })
  .strict();

/** What bringing in the people who were here before would do, before it does it. */
export const priorSeedPreviewSchema = z.object({
  mode: z.literal("preview"),
  /** People with an account made before the waitlist opened who would be added. */
  accounts: z.number().int().nonnegative(),
  /** People with only an early-access request (no account) who would be added. */
  earlyAccess: z.number().int().nonnegative(),
  /** People who were here before and are already on the line; they stay as they are. */
  alreadyInLine: z.number().int().nonnegative(),
  /** People who were here before and are already let in by the env lists; left out. */
  listed: z.number().int().nonnegative(),
});
export type PriorSeedPreview = z.infer<typeof priorSeedPreviewSchema>;

/** What the confirmed call wrote. */
export const priorSeedResultSchema = z.object({
  mode: z.literal("written"),
  /** Entries added to the line. */
  written: z.number().int().nonnegative(),
  /** People already on the line, left as they were. */
  kept: z.number().int().nonnegative(),
});
export type PriorSeedResult = z.infer<typeof priorSeedResultSchema>;
