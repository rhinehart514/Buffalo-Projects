import { z } from "zod";

export const cohortInterestSourceSchema = z.enum([
  "open_cohorts_landing",
  "legacy_waitlist_endpoint",
  "legacy_waitlist_migration",
]);

export const cohortInterestStatusSchema = z.enum(["active", "unsubscribed"]);

/** Public intake contract. Consent must be an affirmative boolean, not truthy. */
export const cohortInterestSubmissionSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  communicationConsent: z.literal(true),
  exploration: z.string().trim().min(1).max(280).optional(),
});

const cohortInterestBaseSchema = z.object({
  id: z.string().min(1),
  source: cohortInterestSourceSchema,
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  migratedAt: z.coerce.date().optional(),
});

/**
 * Admin-only persisted representation. Unsubscribed rows intentionally retain
 * no email or free text; the opaque document ID is the suppression key.
 */
export const cohortInterestSchema = z.discriminatedUnion("status", [
  cohortInterestBaseSchema.extend({
    status: z.literal("active"),
    email: z.string().email().max(254),
    exploration: z.string().max(280).optional(),
    communicationConsent: z.literal(true),
    communicationConsentAt: z.coerce.date(),
    unsubscribedAt: z.null(),
  }),
  cohortInterestBaseSchema.extend({
    status: z.literal("unsubscribed"),
    unsubscribedAt: z.coerce.date(),
  }),
]);

export type CohortInterestSource = z.infer<typeof cohortInterestSourceSchema>;
export type CohortInterestStatus = z.infer<typeof cohortInterestStatusSchema>;
export type CohortInterestSubmission = z.infer<
  typeof cohortInterestSubmissionSchema
>;
export type CohortInterest = z.infer<typeof cohortInterestSchema>;
