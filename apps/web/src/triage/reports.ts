import { z } from "zod";

import { COMPLETENESS_FIELDS } from "@/jobs/completeness";

/** The parts of artifacts/jobs-refresh-report.json that triage reads. */
export const JobsRefreshReportSchema = z.object({
  generatedAt: z.string(),
  validationErrors: z.array(z.string()),
  sourceRuns: z.array(
    z.object({
      sourceId: z.string(),
      organization: z.string(),
      collector: z.string(),
      status: z.enum(["healthy", "partial", "retained", "failed", "not-run"]),
      lastSuccessfulAt: z.string().nullable(),
      observed: z.number(),
      published: z.number(),
      previous: z.number(),
      reason: z.string().nullable(),
    }),
  ),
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

/** The parts of artifacts/events-refresh-report.json that triage reads. */
export const EventsRefreshReportSchema = z.object({
  generatedAt: z.string(),
  feedRuns: z.array(
    z.object({
      feedId: z.string(),
      organization: z.string(),
      status: z.enum(["healthy", "retained", "skipped", "failed"]),
      observed: z.number(),
      published: z.number(),
      rejected: z.array(z.string()),
      reason: z.string().nullable(),
    }),
  ),
  /** The hand-curated re-check; absent in reports from before 2026-10-19. */
  curatedChecks: z
    .object({
      flagged: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          sourceUrl: z.string(),
          flags: z.array(z.object({ kind: z.string(), detail: z.string() })),
          action: z.enum(["hidden", "kept"]),
          heldBack: z.string().nullable(),
          checkedAt: z.string().nullable(),
        }),
      ),
    })
    .optional(),
});

export type JobsRefreshReport = z.infer<typeof JobsRefreshReportSchema>;
export type EventsRefreshReport = z.infer<typeof EventsRefreshReportSchema>;

export type TriageStatus = "failed" | "partial" | "retained" | "skipped";

export interface TriageCase {
  pipeline: "jobs" | "events";
  sourceId: string;
  organization: string;
  collector: string;
  status: TriageStatus;
  observed: number;
  published: number;
  /** Jobs only: records published for this source before the run. */
  previous: number | null;
  lastSuccessfulAt: string | null;
  /** The report's own failure strings; the only text a quote may come from. */
  failureText: string[];
}

const SEVERITY: Record<TriageStatus, number> = {
  failed: 0,
  partial: 1,
  retained: 2,
  skipped: 3,
};

function isTriageStatus(status: string): status is TriageStatus {
  return status in SEVERITY;
}

/**
 * Every source that did not publish a complete, fresh read, ordered by
 * pipeline, then severity, then source id, so the same reports always
 * produce the same list.
 */
export function selectTriageCases(
  jobs: JobsRefreshReport | null,
  events: EventsRefreshReport | null,
): TriageCase[] {
  const cases: TriageCase[] = [];
  for (const run of jobs?.sourceRuns ?? []) {
    if (isTriageStatus(run.status)) {
      cases.push({
        pipeline: "jobs",
        sourceId: run.sourceId,
        organization: run.organization,
        collector: run.collector,
        status: run.status,
        observed: run.observed,
        published: run.published,
        previous: run.previous,
        lastSuccessfulAt: run.lastSuccessfulAt,
        failureText: run.reason ? [run.reason] : [],
      });
    }
  }
  for (const run of events?.feedRuns ?? []) {
    if (isTriageStatus(run.status)) {
      cases.push({
        pipeline: "events",
        sourceId: run.feedId,
        organization: run.organization,
        collector: "feed",
        status: run.status,
        observed: run.observed,
        published: run.published,
        previous: null,
        lastSuccessfulAt: null,
        failureText: [...(run.reason ? [run.reason] : []), ...run.rejected],
      });
    }
  }
  // Hand-curated rows whose cited page disagreed or could not be read. A
  // hidden row is "failed" (a person confirms the removal), a date or venue
  // mismatch is "partial" (the public row may be wrong), and an unreadable
  // page or a held-back removal is "retained" (still shown as before).
  for (const check of events?.curatedChecks?.flagged ?? []) {
    const mismatch = check.flags.some((flag) =>
      /mismatch|not-found/.test(flag.kind),
    );
    cases.push({
      pipeline: "events",
      sourceId: check.id,
      organization: check.name,
      collector: "curated-check",
      status:
        check.action === "hidden"
          ? "failed"
          : mismatch
            ? "partial"
            : "retained",
      observed: 1,
      published: check.action === "hidden" ? 0 : 1,
      previous: null,
      lastSuccessfulAt: check.checkedAt,
      failureText: [
        ...check.flags.map((flag) => `${flag.kind}: ${flag.detail}`),
        ...(check.heldBack ? [check.heldBack] : []),
        `source: ${check.sourceUrl}`,
      ],
    });
  }
  return cases.sort(
    (left, right) =>
      left.pipeline.localeCompare(right.pipeline) ||
      SEVERITY[left.status] - SEVERITY[right.status] ||
      left.sourceId.localeCompare(right.sourceId),
  );
}
