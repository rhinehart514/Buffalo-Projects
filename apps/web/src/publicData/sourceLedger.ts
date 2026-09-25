import { z } from "zod";

export const SOURCE_LEDGER_RUN_STATUSES = [
  "healthy",
  "partial",
  "retained",
  "failed",
  "not-run",
] as const;

/** One bounded attempt to turn a source-owned inventory into public records. */
export const SourceLedgerRunSchema = z.object({
  sourceId: z.string().min(1),
  organization: z.string().min(1),
  collector: z.string().min(1),
  status: z.enum(SOURCE_LEDGER_RUN_STATUSES),
  attemptedAt: z.string().nullable(),
  lastSuccessfulAt: z.string().nullable(),
  observed: z.number().int().min(0),
  published: z.number().int().min(0),
  previous: z.number().int().min(0),
  reason: z.string().nullable(),
});

export type SourceLedgerRunStatus = (typeof SOURCE_LEDGER_RUN_STATUSES)[number];
export type SourceLedgerRun = z.infer<typeof SourceLedgerRunSchema>;

function validTimestamp(value: string | null): boolean {
  return value === null || !Number.isNaN(new Date(value).getTime());
}

function validCount(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

/**
 * Validates the facts every public-data vertical must preserve. Jobs, Events,
 * and future earned verticals remain responsible for their own publication
 * semantics and coverage rules.
 */
export function validateSourceLedgerRuns(
  runs: readonly SourceLedgerRun[],
): string[] {
  const errors: string[] = [];
  const sourceIds = new Set<string>();

  for (const run of runs) {
    const sourceId = run.sourceId.trim() || "unknown source";
    if (sourceIds.has(run.sourceId)) {
      errors.push(`duplicate source run for ${sourceId}`);
    }
    sourceIds.add(run.sourceId);

    if (!run.sourceId.trim()) {
      errors.push("source run does not identify a source");
    }
    if (!run.organization.trim()) {
      errors.push(`${sourceId} does not identify an organization`);
    }
    if (!run.collector.trim()) {
      errors.push(`${sourceId} does not identify a collector`);
    }

    for (const [label, value] of [
      ["observed", run.observed],
      ["published", run.published],
      ["previous", run.previous],
    ] as const) {
      if (!validCount(value)) {
        errors.push(`${sourceId} ${label} count is not a non-negative integer`);
      }
    }

    if (!validTimestamp(run.attemptedAt)) {
      errors.push(`${sourceId} attemptedAt is not a valid timestamp`);
    }
    if (!validTimestamp(run.lastSuccessfulAt)) {
      errors.push(`${sourceId} lastSuccessfulAt is not a valid timestamp`);
    }
    if (run.status === "not-run" && run.attemptedAt !== null) {
      errors.push(`${sourceId} not-run history cannot have attemptedAt`);
    }
    if (run.status !== "not-run" && run.attemptedAt === null) {
      errors.push(`${sourceId} ${run.status} run requires attemptedAt`);
    }
  }

  return errors;
}
