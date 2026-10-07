// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SKILL MODEL (Work context)
// Two independent axes:
//   strength   suggested → shown → vouched   (what the evidence supports)
//   audience   who may see a Shown skill      (what the Builder chose)
// "Shared" is never a strength. A Shown skill belongs to the Builder, never to
// a Project or Organization, and is an Evidence claim, not a certification.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

import { skillTagSchema } from "./vocabulary";

// ── Audience axis ───────────────────────────────────────────────────────

/** An empty audience list means Only me. Sharing never changes entry visibility. */
export const skillAudienceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("profile") }).strict(),
  z.object({ kind: z.literal("community") }).strict(),
]);
export type SkillAudience = z.infer<typeof skillAudienceSchema>;
export type SkillAudienceKind = SkillAudience["kind"];
export const settableSkillAudienceSchema = skillAudienceSchema;
export type SettableSkillAudience = SkillAudience;

export function audienceKey(audience: SkillAudience): string {
  return audience.kind;
}

export function normalizeAudiences(
  audiences: readonly SkillAudience[],
): SkillAudience[] {
  return [
    ...new Map(audiences.map((audience) => [audience.kind, audience])).values(),
  ].sort((a, b) => a.kind.localeCompare(b.kind));
}

/** Read old stored values without reviving employer or asker permissions. */
const storedAudiencesSchema = z
  .array(
    z.union([
      skillAudienceSchema,
      z.object({ kind: z.literal("project-people") }).strict(),
      z
        .object({ kind: z.literal("cohort"), cohortId: z.string().min(1) })
        .strict(),
      z.object({ kind: z.literal("askers") }).strict(),
      z
        .object({ kind: z.literal("application"), shareId: z.string().min(1) })
        .strict(),
    ]),
  )
  .max(40)
  .transform((values) =>
    normalizeAudiences(
      values.flatMap((audience): SkillAudience[] => {
        switch (audience.kind) {
          case "profile":
          case "community":
            return [audience];
          case "project-people":
          case "cohort":
            return [{ kind: "community" }];
          case "askers":
          case "application":
            return [];
        }
      }),
    ),
  );

// ── Evidence ────────────────────────────────────────────────────────────

/** Which part of a WorkEntry a line was read from. `narrative.next` is intent, never evidence. */
export const evidenceFieldSchema = z.enum([
  "title",
  "annotation",
  "shipped",
  "learned",
  "commit",
  "release",
]);
export type EvidenceField = z.infer<typeof evidenceFieldSchema>;

/**
 * How a line supports the Skill. `work-line`: the line describes the Builder
 * doing the work with it. `project-listed`: the line names the Skill without
 * an action, inside a Project whose owner lists it as a primary skill; weaker,
 * but still the Builder's own line.
 */
export const evidenceSupportSchema = z.enum(["work-line", "project-listed"]);
export type EvidenceSupport = z.infer<typeof evidenceSupportSchema>;

/** One exact line of a Builder's own WorkEntry that names a Skill. */
export const skillEvidenceLineSchema = z
  .object({
    skill: skillTagSchema,
    /** The WorkEntry reference: always the Builder's own entry. */
    entryId: z.string().min(1),
    projectId: z.string().min(1).nullable(),
    field: evidenceFieldSchema,
    /** Exact slice of the field's text. Never rewritten. */
    line: z.string().min(1),
    /** Offset of `line` within the field's text. */
    start: z.number().int().nonnegative(),
    occurredAt: z.string(),
    entryVisibility: z.enum(["public", "private"]),
    support: evidenceSupportSchema,
  })
  .strict();
export type SkillEvidenceLine = z.infer<typeof skillEvidenceLineSchema>;

/** A completed Vouch whose witness named the Skill in their own words. */
export const skillVouchSchema = z
  .object({
    vouchId: z.string().min(1),
    authorName: z.string().min(1),
    authorRole: z.string().nullable(),
    projectId: z.string().nullable(),
    /** Exact slice of the witness's text that names the Skill. */
    quote: z.string().min(1),
    /** Whether the Builder lets this Vouch show on their profile. */
    visible: z.boolean(),
  })
  .strict();
export type SkillVouch = z.infer<typeof skillVouchSchema>;

// ── Persisted decisions ────────────────────────────────────────────────

/**
 * The Builder's own decisions about one Skill. This is the only skill state
 * stored as truth; evidence is always re-read from current WorkEntries.
 * Storage: builders/{uid}/skillDecisions/{encodeURIComponent(skill)}
 */
export const skillDecisionSchema = z
  .object({
    skill: skillTagSchema,
    /** ISO time the Builder confirmed it ("Yes, I did this"); null when not confirmed. */
    confirmedAt: z.string().nullable(),
    audiences: storedAudiencesSchema,
    /** "Not me" for this Skill on these WorkEntries. Private to the Builder. */
    dismissedEntryIds: z.array(z.string().min(1)).max(500),
    updatedAt: z.string(),
  })
  .strict();
export type SkillDecision = z.infer<typeof skillDecisionSchema>;

export function emptyDecision(skill: string, now: string): SkillDecision {
  return {
    skill,
    confirmedAt: null,
    audiences: [],
    dismissedEntryIds: [],
    updatedAt: now,
  };
}

// ── Views ───────────────────────────────────────────────────────────────

export const skillStrengthSchema = z.enum(["shown", "vouched"]);
export type SkillStrength = z.infer<typeof skillStrengthSchema>;

/** Found in your work, not yet confirmed or dismissed. Only its Builder sees it. */
export const suggestedSkillSchema = z
  .object({
    skill: skillTagSchema,
    label: z.string(),
    evidence: z.array(skillEvidenceLineSchema).min(1),
  })
  .strict();
export type SuggestedSkill = z.infer<typeof suggestedSkillSchema>;

/** A confirmed Skill with the evidence a particular reader may see. */
export const shownSkillSchema = z
  .object({
    skill: skillTagSchema,
    label: z.string(),
    strength: skillStrengthSchema,
    confirmedAt: z.string(),
    audiences: z.array(skillAudienceSchema),
    evidence: z.array(skillEvidenceLineSchema).min(1),
    vouches: z.array(skillVouchSchema),
  })
  .strict();
export type ShownSkill = z.infer<typeof shownSkillSchema>;

/** A "Not me" the Builder can undo. */
export const dismissedSkillLineSchema = z
  .object({
    skill: skillTagSchema,
    label: z.string(),
    entryId: z.string().min(1),
    line: z.string().nullable(),
  })
  .strict();
export type DismissedSkillLine = z.infer<typeof dismissedSkillLineSchema>;

/**
 * A confirmed Skill whose supporting lines are gone (edited or deleted
 * entries). It is not shown to anyone, including in matches, until a line
 * supports it again; the decision is kept so the Builder doesn't re-confirm.
 */
export const unsupportedSkillSchema = z
  .object({ skill: skillTagSchema, label: z.string() })
  .strict();

/** Everything the Builder sees about their own Skills. */
export const ownSkillsViewSchema = z
  .object({
    suggested: z.array(suggestedSkillSchema),
    shown: z.array(shownSkillSchema),
    dismissed: z.array(dismissedSkillLineSchema),
    unsupported: z.array(unsupportedSkillSchema),
    /** WorkEntries read; 0 means first use. */
    entriesRead: z.number().int().nonnegative(),
    projectsRead: z.number().int().nonnegative(),
  })
  .strict();
export type OwnSkillsView = z.infer<typeof ownSkillsViewSchema>;

// ── Commands ────────────────────────────────────────────────────────────

const entryIdSchema = z.string().trim().min(1).max(256);

/** What the Builder can do with their own Skills. */
export const skillCommandSchema = z.discriminatedUnion("action", [
  /** "Yes, I did this." */
  z.object({ action: z.literal("confirm"), skill: skillTagSchema }).strict(),
  /** Take a Shown skill back to a suggestion; clears its audiences. */
  z.object({ action: z.literal("unconfirm"), skill: skillTagSchema }).strict(),
  /** "Not me" for this Skill on this WorkEntry. */
  z
    .object({
      action: z.literal("dismiss"),
      skill: skillTagSchema,
      entryId: entryIdSchema,
    })
    .strict(),
  /** Undo a "Not me". */
  z
    .object({
      action: z.literal("undismiss"),
      skill: skillTagSchema,
      entryId: entryIdSchema,
    })
    .strict(),
  /** Who may see a Shown skill. An empty list means only you. */
  z
    .object({
      action: z.literal("set-audiences"),
      skill: skillTagSchema,
      audiences: z.array(settableSkillAudienceSchema).max(1),
    })
    .strict(),
]);
export type SkillCommand = z.infer<typeof skillCommandSchema>;
