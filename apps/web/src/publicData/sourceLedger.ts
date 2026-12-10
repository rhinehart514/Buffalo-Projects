import { z } from "zod";

export const SourceLedgerRunStatusSchema = z.enum([
  "healthy",
  "partial",
  "retained",
  "failed",
  "not-run",
]);

/** One bounded attempt to turn a source-owned inventory into public records. */
export const SourceLedgerRunSchema = z.strictObject({
  sourceId: z.string().min(1),
  organization: z.string().min(1),
  collector: z.string().min(1),
  status: SourceLedgerRunStatusSchema,
  attemptedAt: z.string().nullable(),
  lastSuccessfulAt: z.string().nullable(),
  observed: z.number().int().min(0),
  published: z.number().int().min(0),
  previous: z.number().int().min(0),
  reason: z.string().nullable(),
});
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

/**
 * Paging for the list-sources MCP tools. Events has about 1,500 source runs
 * (1.1 MB in one result, 12/10 protocol journey), past what clients take from
 * one tool call, so every list pages and stays under about 25K tokens.
 */
export const SourcePageCursorSchema = z
  .string()
  .regex(/^\d{1,6}$/u, "Pass pagination.nextCursor from the previous page.")
  .describe(
    "pagination.nextCursor from the previous page; omit for the first.",
  );

export const SourcePageSchema = z.object({
  limit: z.number().int().min(1),
  cursor: z.string().nullable(),
  nextCursor: z
    .string()
    .nullable()
    .describe("Pass as cursor for the next page; null on the last page."),
  totalSources: z.number().int().min(0),
});
export type SourcePage = z.infer<typeof SourcePageSchema>;

export function pageSourceRuns<T>(
  runs: readonly T[],
  input: { readonly limit: number; readonly cursor?: string | undefined },
): { readonly items: T[]; readonly pagination: SourcePage } {
  const offset = Math.min(Number(input.cursor ?? "0"), runs.length);
  const end = offset + input.limit;
  return {
    items: runs.slice(offset, end),
    pagination: {
      limit: input.limit,
      cursor: input.cursor ?? null,
      nextCursor: end < runs.length ? String(end) : null,
      totalSources: runs.length,
    },
  };
}
