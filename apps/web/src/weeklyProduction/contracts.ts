import { z } from "zod";

import {
  calendarDaySchema,
  projectReferenceSchema,
  publicationSchema,
  publicUrlSchema,
  recordFields,
  recordIdSchema,
  revisionInputSchema,
} from "@/building/contracts";

export const outputDetailsSchema = z
  .object({
    week: calendarDaySchema,
    title: z.string().trim().min(1).max(160),
    result: z.string().trim().min(10).max(2000),
    qualifiedOn: calendarDaySchema,
    artifactUrl: publicUrlSchema,
    artifactVersion: z.string().trim().min(1).max(128),
    maintainer: z.string().trim().min(1).max(160),
    shipment: z
      .object({
        deliveryEvidenceUrl: publicUrlSchema,
        usableResult: z.literal(true),
      })
      .strict()
      .nullable(),
    opened: z
      .object({
        sourceUrl: publicUrlSchema,
        license: z.string().trim().min(1).max(128),
        licenseUrl: publicUrlSchema,
        readmeUrl: publicUrlSchema,
        instructionsUrl: publicUrlSchema,
        limitations: z.string().trim().min(1).max(1000),
        contributionUrl: publicUrlSchema,
        rightsConfirmed: z.literal(true),
        cleanCheckoutVerified: z.literal(true),
      })
      .strict()
      .nullable(),
  })
  .strict()
  .refine(
    (value) => value.shipment !== null || value.opened !== null,
    "Shipping or opening evidence is required",
  );
export type OutputDetails = z.infer<typeof outputDetailsSchema>;

export const productionRecordSchema = z
  .object({
    ...recordFields,
    project: projectReferenceSchema,
    details: outputDetailsSchema,
    publication: publicationSchema,
    sourceFingerprint: z.string(),
    approvedAt: z.string().datetime().nullable(),
  })
  .strict();
export type ProductionRecord = z.infer<typeof productionRecordSchema>;

export const productionCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
      project: projectReferenceSchema,
      details: outputDetailsSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("publish"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
      approveExactContent: z.literal(true),
    })
    .strict(),
  z
    .object({
      action: z.literal("withdraw"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
    })
    .strict(),
]);
export type ProductionCommand = z.infer<typeof productionCommandSchema>;
