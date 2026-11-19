// An Adjustment: an Organization's own correction to a role or event that a
// source listed for it (ADR 0006). It never rewrites the source; Jobs and
// Events read it by reference and show what the Organization said, dated.

import { z } from "zod";

import { EMPLOYER_ANSWERS } from "./employerAnswer";

export const adjustedRecordTypeSchema = z.enum([
  "jobs.opening",
  "events.event",
]);
export type AdjustedRecordType = z.infer<typeof adjustedRecordTypeSchema>;

/** What the Organization says about the record, as it typed it. */
export const adjustmentFieldsSchema = z
  .object({
    /** The role is filled or withdrawn; the event isn't happening. */
    closed: z.boolean(),
    /** Pay exactly as the employer states it. Never estimated. */
    pay: z.string().trim().min(1).max(120).nullable(),
    /** Where it really is, when the source got it wrong. */
    location: z.string().trim().min(1).max(160).nullable(),
    /** A line shown with the record, such as "Hiring two for spring". */
    note: z.string().trim().min(1).max(280).nullable(),
  })
  .strict();
export type AdjustmentFields = z.infer<typeof adjustmentFieldsSchema>;

/**
 * The team's one answer about a role a source listed: still hiring, filled or
 * always hiring. It is kept on the role's Adjustment, so there is one place it
 * lives whether it was given on the page or from a reply link, and every index
 * reads it from there. Older documents have none of these fields.
 */
export const roleAnswerFieldsSchema = z.object({
  answer: z.enum(EMPLOYER_ANSWERS).nullable().default(null),
  answeredAt: z.string().datetime().nullable().default(null),
  /** `team:{uid}` for the page, `link:{linkId}` for a reply link. */
  answeredBy: z.string().min(1).max(200).nullable().default(null),
  /** What the role was called when it was answered, so a filled role can still be named. */
  label: z.string().trim().min(1).max(300).nullable().default(null),
});
export type RoleAnswerFields = z.infer<typeof roleAnswerFieldsSchema>;

export const NO_ROLE_ANSWER: RoleAnswerFields = {
  answer: null,
  answeredAt: null,
  answeredBy: null,
  label: null,
};

export const adjustmentSchema = adjustmentFieldsSchema.extend({
  ...roleAnswerFieldsSchema.shape,
  organizationId: z.string().min(1),
  recordType: adjustedRecordTypeSchema,
  recordId: z.string().min(1).max(300),
  updatedBy: z.string().min(1),
  updatedAt: z.string().datetime(),
  revision: z.number().int().positive(),
});
export type OrganizationAdjustment = z.infer<typeof adjustmentSchema>;

export const adjustmentCommandSchema = z
  .object({
    recordType: adjustedRecordTypeSchema,
    recordId: z.string().min(1).max(300),
    /** 0 when there is no adjustment yet. */
    expectedRevision: z.number().int().nonnegative(),
    fields: adjustmentFieldsSchema,
  })
  .strict();
export type AdjustmentCommand = z.infer<typeof adjustmentCommandSchema>;

/** One document per record: `{recordType}:{recordId}`, made path-safe. */
export function adjustmentDocumentId(
  recordType: AdjustedRecordType,
  recordId: string,
): string {
  return `${recordType}:${encodeURIComponent(recordId)}`;
}

/** An adjustment that says nothing (open, no answer, pay, place or note) is removed. */
export function adjustmentIsEmpty(
  fields: AdjustmentFields & Partial<Pick<RoleAnswerFields, "answer">>,
): boolean {
  return (
    !fields.closed &&
    (fields.answer ?? null) === null &&
    fields.pay === null &&
    fields.location === null &&
    fields.note === null
  );
}

/** Who gave a role answer, as stored on the Adjustment. */
export type RoleAnswerer =
  | { readonly kind: "team"; readonly uid: string }
  | { readonly kind: "link"; readonly linkId: string };

export function answeredByValue(by: RoleAnswerer): string {
  return by.kind === "team" ? `team:${by.uid}` : `link:${by.linkId}`;
}

/** The answer a role's Adjustment holds, reading an older "It's filled" as Filled. */
export function adjustmentAnswer(adjustment: OrganizationAdjustment): {
  readonly answer: (typeof EMPLOYER_ANSWERS)[number];
  readonly at: string;
} | null {
  if (adjustment.answer && adjustment.answeredAt) {
    return { answer: adjustment.answer, at: adjustment.answeredAt };
  }
  if (adjustment.recordType === "jobs.opening" && adjustment.closed) {
    return { answer: "filled", at: adjustment.updatedAt };
  }
  return null;
}

/** A page answer: one role the page lists, and what its team says about it. */
export const roleAnswerCommandSchema = z
  .object({
    recordId: z.string().min(1).max(300),
    /** The role's title as the page shows it; kept so a filled role stays named. */
    label: z.string().trim().min(1).max(300),
    answer: z.enum(EMPLOYER_ANSWERS),
  })
  .strict();
export type RoleAnswerCommand = z.infer<typeof roleAnswerCommandSchema>;
