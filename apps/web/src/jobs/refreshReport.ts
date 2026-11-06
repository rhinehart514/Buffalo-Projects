import { z } from "zod";

import type { CollectorFailure } from "./collectors/types";
import { COMPLETENESS_FIELDS } from "./completeness";
import { JobSourceRunSchema } from "./schema";

export const CollectorFailureSchema = z.object({
  kind: z.enum(["listing", "detail", "organization", "response"]),
  code: z.enum([
    "timeout",
    "aborted",
    "http",
    "response_too_large",
    "invalid_json",
    "invalid_response",
    "invalid_url",
    "unapproved_host",
    "robots_disallowed",
    "robots_unavailable",
    "organization_mismatch",
    "truncated",
    "fetch",
  ]),
  message: z.string(),
  httpStatus: z.number().nullable(),
  url: z.string().nullable(),
  externalId: z.string().nullable(),
}) satisfies z.ZodType<CollectorFailure>;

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
