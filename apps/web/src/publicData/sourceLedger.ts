export type SourceLedgerRunStatus =
  | "healthy"
  | "partial"
  | "retained"
  | "failed"
  | "not-run";

/** One bounded attempt to turn a source-owned inventory into public records. */
export interface SourceLedgerRun {
  sourceId: string;
  organization: string;
  collector: string;
  status: SourceLedgerRunStatus;
  attemptedAt: string | null;
  lastSuccessfulAt: string | null;
  observed: number;
  published: number;
  previous: number;
  reason: string | null;
}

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
