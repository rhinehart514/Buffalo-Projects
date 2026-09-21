import { z } from "zod";

import {
  projectReferenceSchema,
  publicationSchema,
  publicUrlSchema,
  recordFields,
  recordIdSchema,
  revisionInputSchema,
} from "@/building/contracts";

export const exhibitDetailsSchema = z
  .object({
    format: z.enum(["software", "hardware", "research", "service", "other"]),
    question: z.string().trim().min(1).max(500),
    before: z.string().trim().min(1).max(2000),
    now: z.string().trim().min(1).max(2000),
    learned: z.string().trim().max(2000),
    nextNeed: z.string().trim().max(1000),
    demoUrl: publicUrlSchema.nullable(),
    allowScienceFairDisplay: z.boolean(),
  })
  .strict();
export type ExhibitDetails = z.infer<typeof exhibitDetailsSchema>;

export const exhibitEvidenceSchema = z
  .object({
    workEntryId: recordIdSchema,
    title: z.string().max(200),
    links: z.array(publicUrlSchema).max(12),
    fingerprint: z.string(),
  })
  .strict();
export const exhibitRecordSchema = z
  .object({
    ...recordFields,
    project: projectReferenceSchema,
    title: z.string().min(1).max(160),
    details: exhibitDetailsSchema,
    evidence: z.array(exhibitEvidenceSchema).max(12),
    askId: recordIdSchema.nullable(),
    publication: publicationSchema,
    sourceFingerprint: z.string(),
    approvedAt: z.string().datetime().nullable(),
  })
  .strict();
export type ExhibitRecord = z.infer<typeof exhibitRecordSchema>;

export const exhibitCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      id: recordIdSchema,
      expectedRevision: revisionInputSchema,
      project: projectReferenceSchema,
      details: exhibitDetailsSchema,
      workEntryIds: z.array(recordIdSchema).max(12),
      askId: recordIdSchema.nullable(),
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
export type ExhibitCommand = z.infer<typeof exhibitCommandSchema>;
