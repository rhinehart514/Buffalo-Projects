// An Adjustment: an Organization's own correction to a role or event that a
// source listed for it (ADR 0006). It never rewrites the source; Jobs and
// Events read it by reference and show what the Organization said, dated.

import { z } from "zod";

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

export const adjustmentSchema = adjustmentFieldsSchema.extend({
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

/** An adjustment that says nothing (open, no pay, place or note) is removed. */
export function adjustmentIsEmpty(fields: AdjustmentFields): boolean {
  return (
    !fields.closed &&
    fields.pay === null &&
    fields.location === null &&
    fields.note === null
  );
}
