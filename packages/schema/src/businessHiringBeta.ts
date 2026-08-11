import { z } from "zod";

export const businessHiringTimingSchema = z.enum([
  "hiring_now",
  "next_90_days",
  "exploring",
]);

/**
 * One real role is the beta unit. The intake asks for enough context to judge
 * whether an evidence-backed search can be run without creating org access.
 */
export const businessHiringBetaSubmissionSchema = z.object({
  contactName: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  businessName: z.string().trim().min(1).max(160),
  website: z.string().trim().url().max(500).optional(),
  roleTitle: z.string().trim().min(1).max(160),
  roleOutcome: z.string().trim().min(1).max(500),
  hiringTiming: businessHiringTimingSchema,
  communicationConsent: z.literal(true),
});

export const businessHiringBetaInterestSchema =
  businessHiringBetaSubmissionSchema.extend({
    id: z.string().min(1),
    source: z.literal("jobs_hiring_beta"),
    status: z.literal("active"),
    communicationConsentAt: z.coerce.date(),
    createdAt: z.coerce.date(),
    updatedAt: z.coerce.date(),
  });

export type BusinessHiringTiming = z.infer<typeof businessHiringTimingSchema>;
export type BusinessHiringBetaSubmission = z.infer<
  typeof businessHiringBetaSubmissionSchema
>;
export type BusinessHiringBetaInterest = z.infer<
  typeof businessHiringBetaInterestSchema
>;
