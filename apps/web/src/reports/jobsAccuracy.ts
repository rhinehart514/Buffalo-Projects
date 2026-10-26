import { z } from "zod";

import {
  ACCURACY_ERROR_TYPES,
  ACCURACY_FIELDS,
  AccuracyErrorTypeSchema,
  AccuracyFieldSchema,
  JobAuditResultSchema,
  type AccuracyErrorType,
  type JobAuditResult,
} from "@/jobs/accuracy/schema";

/**
 * The weekly jobs accuracy report: a sample of published jobs compared with
 * their live sources. Rates are shares of the verified jobs. When more than
 * a quarter of the sample cannot be read, the week is marked unverifiable
 * and publishes no rate: the readable part would not stand for the rest.
 */

export const JOBS_ACCURACY_SCHEMA_VERSION = 1 as const;
/** Above this share of unreadable jobs, the week publishes no rate. */
export const UNVERIFIABLE_LIMIT = 0.25;
/** A source whose sampled jobs err more often than this is flagged. */
export const SOURCE_ALERT_RATE = 0.15;

export const ACCURACY_METHODS = ["automated", "manual-agent baseline"] as const;

const RateSchema = z.number().min(0).max(1).nullable();
const CountSchema = z.number().int().nonnegative();

const ErrorTypeTotalSchema = z.strictObject({
  type: AccuracyErrorTypeSchema,
  /** Jobs with at least one error of this type. */
  count: CountSchema,
  rate: RateSchema,
});

const SourceTotalSchema = z.strictObject({
  sourceId: z.string(),
  sampled: CountSchema,
  verified: CountSchema,
  unverifiable: CountSchema,
  withError: CountSchema,
  errorRate: RateSchema,
});

const AlertSchema = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("source-error-rate"),
    sourceId: z.string(),
    withError: CountSchema,
    verified: CountSchema,
    errorRate: z.number(),
  }),
  z.strictObject({
    kind: z.literal("new-error-type"),
    type: AccuracyErrorTypeSchema,
    count: CountSchema,
    previousWeek: z.string(),
  }),
]);
export type AccuracyAlert = z.infer<typeof AlertSchema>;

const ExampleSchema = z.strictObject({
  type: AccuracyErrorTypeSchema,
  jobId: z.string(),
  employer: z.string().nullable(),
  title: z.string().nullable(),
  shown: z.string(),
  source: z.string(),
});

const CountsSchema = z.strictObject({
  sampled: CountSchema,
  verified: CountSchema,
  unverifiable: CountSchema,
  exact: CountSchema,
  withError: CountSchema,
});

export const JobsAccuracyReportSchema = z
  .strictObject({
    schemaVersion: z.literal(JOBS_ACCURACY_SCHEMA_VERSION),
    week: z.string().regex(/^\d{4}-W\d{2}$/),
    checkedOn: z.iso.date(),
    method: z.enum(ACCURACY_METHODS),
    methodNote: z.string(),
    snapshotGeneratedAt: z.string(),
    sampling: z.strictObject({
      seed: z.string(),
      rule: z.string(),
      population: CountSchema,
    }),
    /** Every sampled job id, in sample order. */
    sampleIds: z.array(z.string()),
    status: z.enum(["published", "unverifiable"]),
    counts: CountsSchema,
    errorRate: RateSchema,
    errorTypes: z.array(ErrorTypeTotalSchema),
    fieldsChecked: z.array(
      z.strictObject({ field: AccuracyFieldSchema, count: CountSchema }),
    ),
    sources: z.array(SourceTotalSchema),
    alerts: z.array(AlertSchema),
    examples: z.array(ExampleSchema),
    results: z.array(JobAuditResultSchema),
  })
  .superRefine((report, context) => {
    const { counts } = report;
    if (
      counts.verified + counts.unverifiable !== counts.sampled ||
      counts.exact + counts.withError !== counts.verified
    ) {
      context.addIssue({ code: "custom", message: "counts do not add up" });
    }
    if (report.sampleIds.length !== counts.sampled) {
      context.addIssue({
        code: "custom",
        message: "sampleIds must list the whole sample",
      });
    }
    // The manual baseline recorded totals, not per-job verdicts.
    if (
      report.method === "automated" &&
      report.results.length !== counts.sampled
    ) {
      context.addIssue({
        code: "custom",
        message: "an automated week records every job's result",
      });
    }
    if ((report.status === "published") !== (report.errorRate !== null)) {
      context.addIssue({
        code: "custom",
        message: "only a published week carries an error rate",
      });
    }
  });
export type JobsAccuracyReport = z.infer<typeof JobsAccuracyReportSchema>;

export interface AccuracyReportInput {
  week: string;
  checkedOn: string;
  method: (typeof ACCURACY_METHODS)[number];
  methodNote: string;
  snapshotGeneratedAt: string;
  seed: string;
  rule: string;
  population: number;
  results: readonly JobAuditResult[];
  /** The latest earlier published report, for new-error-type alerts. */
  previous: JobsAccuracyReport | null;
}

const MAX_EXAMPLES_PER_TYPE = 3;

function share(count: number, of: number): number {
  return of === 0 ? 0 : Number((count / of).toFixed(4));
}

export function isUnverifiableWeek(
  sampled: number,
  unverifiable: number,
): boolean {
  return sampled === 0 || unverifiable / sampled > UNVERIFIABLE_LIMIT;
}

function errorTypesOf(result: JobAuditResult): Set<AccuracyErrorType> {
  return result.verdict === "error"
    ? new Set(result.errors.map((error) => error.type))
    : new Set();
}

function sourceTotals(
  results: readonly JobAuditResult[],
  published: boolean,
): JobsAccuracyReport["sources"] {
  const bySource = new Map<string, JobAuditResult[]>();
  for (const result of results) {
    const list = bySource.get(result.sourceId) ?? [];
    list.push(result);
    bySource.set(result.sourceId, list);
  }
  return [...bySource]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([sourceId, list]) => {
      const unverifiable = list.filter(
        (result) => result.verdict === "unverifiable",
      ).length;
      const verified = list.length - unverifiable;
      const withError = list.filter(
        (result) => result.verdict === "error",
      ).length;
      return {
        sourceId,
        sampled: list.length,
        verified,
        unverifiable,
        withError,
        errorRate:
          published && verified > 0 ? share(withError, verified) : null,
      };
    });
}

function alertsFor(
  status: JobsAccuracyReport["status"],
  sources: JobsAccuracyReport["sources"],
  errorTypes: JobsAccuracyReport["errorTypes"],
  previous: JobsAccuracyReport | null,
): AccuracyAlert[] {
  if (status !== "published") {
    return [];
  }
  const alerts: AccuracyAlert[] = sources
    .filter(
      (source) =>
        source.errorRate !== null && source.errorRate > SOURCE_ALERT_RATE,
    )
    .map((source) => ({
      kind: "source-error-rate",
      sourceId: source.sourceId,
      withError: source.withError,
      verified: source.verified,
      errorRate: source.errorRate ?? 0,
    }));
  if (previous) {
    const before = new Map(
      previous.errorTypes.map((total) => [total.type, total.count]),
    );
    for (const total of errorTypes) {
      if (total.count > 0 && (before.get(total.type) ?? 0) === 0) {
        alerts.push({
          kind: "new-error-type",
          type: total.type,
          count: total.count,
          previousWeek: previous.week,
        });
      }
    }
  }
  return alerts;
}

export function buildAccuracyReport(
  input: AccuracyReportInput,
): JobsAccuracyReport {
  const results = [...input.results];
  const sampled = results.length;
  const unverifiable = results.filter(
    (result) => result.verdict === "unverifiable",
  ).length;
  const verified = sampled - unverifiable;
  const withError = results.filter(
    (result) => result.verdict === "error",
  ).length;
  const status = isUnverifiableWeek(sampled, unverifiable)
    ? "unverifiable"
    : "published";
  const published = status === "published";
  const errorTypes = ACCURACY_ERROR_TYPES.map((type) => {
    const count = results.filter((result) =>
      errorTypesOf(result).has(type),
    ).length;
    return { type, count, rate: published ? share(count, verified) : null };
  });
  const sources = sourceTotals(results, published);
  const examples = ACCURACY_ERROR_TYPES.flatMap((type) =>
    results
      .flatMap((result) =>
        result.verdict === "error"
          ? result.errors
              .filter((error) => error.type === type)
              .slice(0, 1)
              .map((error) => ({
                type,
                jobId: result.jobId,
                employer: result.employer,
                title: result.title,
                shown: error.shown,
                source: error.source,
              }))
          : [],
      )
      .slice(0, MAX_EXAMPLES_PER_TYPE),
  );
  return JobsAccuracyReportSchema.parse({
    schemaVersion: JOBS_ACCURACY_SCHEMA_VERSION,
    week: input.week,
    checkedOn: input.checkedOn,
    method: input.method,
    methodNote: input.methodNote,
    snapshotGeneratedAt: input.snapshotGeneratedAt,
    sampling: {
      seed: input.seed,
      rule: input.rule,
      population: input.population,
    },
    sampleIds: results.map((result) => result.jobId),
    status,
    counts: {
      sampled,
      verified,
      unverifiable,
      exact: verified - withError,
      withError,
    },
    errorRate: published ? share(withError, verified) : null,
    errorTypes,
    fieldsChecked: ACCURACY_FIELDS.map((field) => ({
      field,
      count: results.filter(
        (result) =>
          result.verdict !== "unverifiable" && result.checked.includes(field),
      ).length,
    })),
    sources,
    alerts: alertsFor(status, sources, errorTypes, input.previous),
    examples,
    results,
  });
}

// ━━━ Text outputs ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

function percent(rate: number | null): string {
  return rate === null ? "n/a" : `${Math.round(rate * 100)}%`;
}

/** The week in Markdown, for the terminal. */
export function accuracySummaryMarkdown(report: JobsAccuracyReport): string {
  const { counts } = report;
  const lines = [
    `# Jobs accuracy ${report.week} (${report.checkedOn})`,
    "",
    `Method: ${report.method}. Sample: ${counts.sampled} of ${report.sampling.population} published jobs (seed ${report.sampling.seed}).`,
    "",
  ];
  if (report.status === "unverifiable") {
    lines.push(
      `**Unverifiable week.** ${counts.unverifiable} of ${counts.sampled} sampled jobs could not be read at their source (limit ${percent(UNVERIFIABLE_LIMIT)}). No rate is published.`,
    );
  } else {
    lines.push(
      `**${counts.exact} of ${counts.verified} verified jobs exactly right** (${percent(report.errorRate)} with at least one error; ${counts.unverifiable} unverifiable).`,
      "",
      "| Error | Jobs | Rate |",
      "| --- | ---: | ---: |",
      ...report.errorTypes.map(
        (total) =>
          `| ${total.type} | ${total.count} | ${percent(total.rate)} |`,
      ),
    );
  }
  const unread = report.results.filter(
    (result) => result.verdict === "unverifiable",
  );
  if (unread.length > 0) {
    lines.push(
      "",
      "Unverifiable:",
      ...unread.map((result) =>
        result.verdict === "unverifiable"
          ? `- ${result.employer ?? "?"}, ${result.title ?? "?"}: ${result.reason} (${result.detail})`
          : "",
      ),
    );
  }
  if (report.alerts.length > 0) {
    lines.push(
      "",
      "Alerts:",
      ...report.alerts.map((alert) =>
        alert.kind === "source-error-rate"
          ? `- ${alert.sourceId}: ${alert.withError} of ${alert.verified} jobs wrong (${percent(alert.errorRate)})`
          : `- new error type ${alert.type}: ${alert.count} jobs (none in ${alert.previousWeek})`,
      ),
    );
  }
  return lines.join("\n");
}

/** A ready-to-paste GitHub issue body for each flagged source. */
export function sourceIssueBodies(
  report: JobsAccuracyReport,
): Array<{ sourceId: string; title: string; body: string }> {
  return report.alerts.flatMap((alert) => {
    if (alert.kind !== "source-error-rate") {
      return [];
    }
    const failing = report.results.filter(
      (result) =>
        result.sourceId === alert.sourceId && result.verdict === "error",
    );
    const rows = failing.flatMap((result) =>
      result.verdict === "error"
        ? result.errors.map(
            (error) =>
              `| ${result.title ?? "?"} | ${error.type} | ${error.shown} | ${error.source} | ${result.url ?? ""} |`,
          )
        : [],
    );
    // An issue lists the errors the final classification still holds; a
    // source with none left gets no issue.
    if (rows.length === 0) {
      return [];
    }
    return [
      {
        sourceId: alert.sourceId,
        title: `Jobs accuracy ${report.week}: ${alert.sourceId} at ${percent(alert.errorRate)} errors`,
        body: [
          `The ${report.week} accuracy audit found ${alert.withError} of ${alert.verified} sampled jobs from \`${alert.sourceId}\` wrong against the live source (alert threshold ${percent(SOURCE_ALERT_RATE)}).`,
          "",
          "| Job | Error | Shown | Source | Link |",
          "| --- | --- | --- | --- | --- |",
          ...rows,
          "",
          `Report: \`apps/web/src/data/reports/jobs-accuracy-${report.week}.json\`. Check the collector for this source before the next refresh.`,
        ].join("\n"),
      },
    ];
  });
}

// ━━━ History ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

/**
 * One source's part of a week's sample. The manual baseline recorded totals
 * only, so its sources carry how many jobs were sampled and null results.
 */
export const JobsAccuracyWeekSourceSchema = z.strictObject({
  sourceId: z.string(),
  sampled: CountSchema,
  verified: CountSchema.nullable(),
  withError: CountSchema.nullable(),
  errorRate: RateSchema,
});
export type JobsAccuracyWeekSource = z.infer<
  typeof JobsAccuracyWeekSourceSchema
>;

export const JobsAccuracyWeekSchema = z.strictObject({
  week: z.string(),
  checkedOn: z.iso.date(),
  method: z.enum(ACCURACY_METHODS),
  status: z.enum(["published", "unverifiable"]),
  counts: CountsSchema,
  errorRate: RateSchema,
  errorTypes: z.array(ErrorTypeTotalSchema),
  sources: z.array(JobsAccuracyWeekSourceSchema),
});
export type JobsAccuracyWeek = z.infer<typeof JobsAccuracyWeekSchema>;

/** Every week's headline figures, newest first: what the methodology page shows. */
export const JobsAccuracyHistorySchema = z.strictObject({
  schemaVersion: z.literal(JOBS_ACCURACY_SCHEMA_VERSION),
  weeks: z.array(JobsAccuracyWeekSchema),
});
export type JobsAccuracyHistory = z.infer<typeof JobsAccuracyHistorySchema>;

/** A sampled job id is `${sourceId}:${externalId}`; source ids have no colon. */
function sampledSourceId(jobId: string): string {
  const colon = jobId.indexOf(":");
  return colon === -1 ? jobId : jobId.slice(0, colon);
}

function weekSources(report: JobsAccuracyReport): JobsAccuracyWeekSource[] {
  if (report.method === "automated") {
    return report.sources.map((source) => ({
      sourceId: source.sourceId,
      sampled: source.sampled,
      verified: source.verified,
      withError: source.withError,
      errorRate: source.errorRate,
    }));
  }
  const sampled = new Map<string, number>();
  for (const jobId of report.sampleIds) {
    const sourceId = sampledSourceId(jobId);
    sampled.set(sourceId, (sampled.get(sourceId) ?? 0) + 1);
  }
  return [...sampled]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([sourceId, count]) => ({
      sourceId,
      sampled: count,
      verified: null,
      withError: null,
      errorRate: null,
    }));
}

export function accuracyHistory(
  reports: readonly JobsAccuracyReport[],
): JobsAccuracyHistory {
  return {
    schemaVersion: JOBS_ACCURACY_SCHEMA_VERSION,
    weeks: [...reports]
      .sort((left, right) => right.week.localeCompare(left.week))
      .map((report) => ({
        week: report.week,
        checkedOn: report.checkedOn,
        method: report.method,
        status: report.status,
        counts: report.counts,
        errorRate: report.errorRate,
        errorTypes: report.errorTypes,
        sources: weekSources(report),
      })),
  };
}

/** The newest week that published a rate; null before the first. */
export function latestPublishedWeek(
  history: JobsAccuracyHistory,
): JobsAccuracyWeek | null {
  return history.weeks.find((week) => week.status === "published") ?? null;
}
