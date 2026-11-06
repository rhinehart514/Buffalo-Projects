import { z } from "zod";

import { COMPLETENESS_FIELDS } from "./completeness";
import { JobSourceRunSchema } from "./schema";

import { CollectorFailureSchema } from "@/lib/http/collectionFailure";

/** The parts of artifacts/jobs-refresh-report.json that triage reads. */
export const JobsRefreshReportSchema = z.object({
  generatedAt: z.string(),
  validationErrors: z.array(z.string()),
  sourceRuns: z.array(JobSourceRunSchema.omit({ attemptedAt: true }).strip()),
  sourceFailures: z
    .record(z.string(), z.array(CollectorFailureSchema))
    .optional(),
  /** Absent in reports from before 2026-10-26. */
  completenessDrift: z
    .array(
      z.object({
        sourceId: z.string(),
        organization: z.string().nullable(),
        field: z.enum(COMPLETENESS_FIELDS),
        previousShare: z.number(),
        currentShare: z.number(),
        previousPostings: z.number(),
        currentPostings: z.number(),
      }),
    )
    .optional(),
});
