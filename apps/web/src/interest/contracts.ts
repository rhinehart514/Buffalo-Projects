// Interest: one person telling one Organization, role or event "I care".
// Client-safe; the store is server-only.

import { z } from "zod";

export const INTEREST_DAYS = 90;
export const INTEREST_NOTE_MAX = 280;
export const INTEREST_BATCH_MAX = 20;

export const interestKindSchema = z.enum(["organization", "job", "event"]);
export type InterestKind = z.infer<typeof interestKindSchema>;

export const interestLevelSchema = z.enum(["follow", "notify", "interested"]);
export type InterestLevel = z.infer<typeof interestLevelSchema>;

/** Organizations take "follow"; roles and events take "notify" or "interested". */
export const LEVELS_BY_KIND: Record<InterestKind, readonly InterestLevel[]> = {
  organization: ["follow"],
  job: ["notify", "interested"],
  event: ["notify", "interested"],
};

export function levelFits(kind: InterestKind, level: InterestLevel): boolean {
  return LEVELS_BY_KIND[kind].includes(level);
}

/** A same-site path, so a stored link can never leave the product. */
const pathSchema = z
  .string()
  .max(300)
  .regex(/^\/(?!\/)/u, "Must be a path on this site");

export const interestTargetSchema = z.object({
  kind: interestKindSchema,
  id: z.string().trim().min(1).max(200),
  /** The Organization the interest is told to; equals id for an Organization. */
  organizationId: z.string().trim().min(1).max(200),
});
export type InterestTarget = z.infer<typeof interestTargetSchema>;

export const interestSchema = z.object({
  uid: z.string().min(1),
  target: interestTargetSchema,
  level: interestLevelSchema,
  shared: z.boolean(),
  note: z.string().max(INTEREST_NOTE_MAX),
  /** What the person saw when they said it, so their own list is readable. */
  label: z.string().trim().max(160),
  href: pathSchema,
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
});
export type Interest = z.infer<typeof interestSchema>;

export const expressInterestInputSchema = z
  .object({
    target: interestTargetSchema,
    level: interestLevelSchema,
    shared: z.boolean().default(false),
    note: z.string().trim().max(INTEREST_NOTE_MAX).default(""),
    label: z.string().trim().max(160).default(""),
    href: pathSchema,
  })
  .refine((input) => levelFits(input.target.kind, input.level), {
    message: "That isn't available for this kind of thing.",
    path: ["level"],
  });
export type ExpressInterestInput = z.infer<typeof expressInterestInputSchema>;

export const withdrawInterestInputSchema = z.object({
  target: interestTargetSchema.pick({ kind: true, id: true }),
});

/** `kind:id` as a page names a target when asking for its state. */
export function targetKey(target: Pick<InterestTarget, "kind" | "id">): string {
  return `${target.kind}:${target.id}`;
}

/** A role or event's interest id: the last segment of its public path. */
export function targetIdFromHref(href: string): string {
  const last = href.split(/[?#]/u)[0]?.split("/").filter(Boolean).at(-1) ?? "";
  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
}

export function parseTargetKey(
  key: string,
): Pick<InterestTarget, "kind" | "id"> | null {
  const at = key.indexOf(":");
  const kind = interestKindSchema.safeParse(key.slice(0, at));
  const id = key.slice(at + 1);
  return at > 0 && kind.success && id ? { kind: kind.data, id } : null;
}

/** What a person's own page shows for one target. */
export const interestStateSchema = z.object({
  level: interestLevelSchema,
  shared: z.boolean(),
  note: z.string(),
  expiresAt: z.string(),
});
export type InterestState = z.infer<typeof interestStateSchema>;

export const interestStatesSchema = z.object({
  states: z.record(z.string(), interestStateSchema),
});

export const interestListSchema = z.object({
  interests: z.array(interestSchema),
});

/** What an Organization's team sees about one role or event. */
export interface TargetInterest {
  notify: number;
  interested: number;
  /** Only people who chose to share, still within their 90 days. */
  named: { name: string; note: string }[];
}

export interface OrganizationInterest {
  followers: number;
  perTarget: Record<string, TargetInterest>;
}

export const organizationInterestSchema = z.object({
  followers: z.number(),
  perTarget: z.record(
    z.string(),
    z.object({
      notify: z.number(),
      interested: z.number(),
      named: z.array(z.object({ name: z.string(), note: z.string() })),
    }),
  ),
});

export const EMPTY_INTEREST: OrganizationInterest = {
  followers: 0,
  perTarget: {},
};

export function interestExpired(
  interest: Pick<Interest, "expiresAt">,
  now: Date,
): boolean {
  return interest.expiresAt <= now.toISOString();
}

/** A new listing for something a person asked to hear about. */
export const interestMatchSchema = z.object({
  /** `kind:id` of the interest this answers. */
  interestKey: z.string(),
  kind: z.enum(["job", "event"]),
  /** The listed record's id. */
  id: z.string(),
  /** What made it a match, in words the person can read. */
  because: z.string(),
  title: z.string(),
  organization: z.string(),
  details: z.array(z.string()),
  /** Site-relative detail path. */
  path: z.string(),
  /** When Buffalo Projects first listed it. */
  listedAt: z.string(),
});
export type InterestMatch = z.infer<typeof interestMatchSchema>;

export const interestMatchesSchema = z.object({
  matches: z.array(interestMatchSchema),
});
