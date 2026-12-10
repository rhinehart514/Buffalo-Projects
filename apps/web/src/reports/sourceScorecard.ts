import { z } from "zod";

import type { JobsAccuracyHistory } from "./jobsAccuracy";

import {
  COMPLETENESS_FIELDS,
  completenessBySource,
  share,
  totalCompleteness,
  type FieldCounts,
} from "@/jobs/completeness";
import type { PublishedJobsSnapshot } from "@/jobs/schema";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";

/**
 * The per-source quality scorecard: for each source in the published
 * snapshot, how completely its postings state the facts people filter on,
 * and what the weekly accuracy audit last found for it. Sources added since
 * the last audit say so instead of borrowing the corpus rate.
 */

export const SOURCE_SCORECARD_PATH = "/api/jobs/sources";

const ShareSchema = z
  .number()
  .min(0)
  .max(1)
  .nullable()
  .describe("Fraction from 0 to 1; null when the source has no postings.");

export const StatedSharesSchema = z
  .strictObject({
    pay: ShareSchema.describe(
      "Postings with quote-backed pay (what payDisclosed=true matches).",
    ),
    workMode: ShareSchema.describe("Postings whose workMode is not unknown."),
    employmentType: ShareSchema.describe(
      "Postings whose employmentType is not unknown.",
    ),
    postedDate: ShareSchema.describe("Postings with the source's postedAt."),
    shift: ShareSchema.describe(
      "Postings that state a shift (day, evening, night, weekend, rotating, on call), with the quote.",
    ),
    hoursPerWeek: ShareSchema.describe("Postings that state weekly hours."),
    license: ShareSchema.describe(
      "Postings that state a required license or certification.",
    ),
    entryLevel: ShareSchema.describe(
      "Postings that say they are entry level or need no experience.",
    ),
    benefits: ShareSchema.describe("Postings that list at least one benefit."),
    signOnBonus: ShareSchema.describe(
      "Postings that state a sign-on bonus amount.",
    ),
  })
  .describe("Share of postings that state each fact.");
export type StatedShares = z.infer<typeof StatedSharesSchema>;

export const SourceAuditSchema = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("audited"),
    week: z.string(),
    checkedOn: z.iso.date(),
    sampled: z.number().int().nonnegative(),
    verified: z.number().int().nonnegative(),
    withError: z.number().int().nonnegative(),
    errorRate: ShareSchema.describe(
      "Sampled jobs with any error, of those verified. A few jobs per source: a flag, not a measurement.",
    ),
  }),
  z.strictObject({
    status: z
      .literal("sampled-totals-only")
      .describe(
        "Sampled in a week that recorded totals only, so there is no per-source result.",
      ),
    week: z.string(),
    checkedOn: z.iso.date(),
    sampled: z.number().int().nonnegative(),
  }),
  z.strictObject({ status: z.literal("not-yet-audited") }),
]);
export type SourceAudit = z.infer<typeof SourceAuditSchema>;

export const SourceQualitySchema = z.strictObject({
  postings: z.number().int().nonnegative(),
  stated: StatedSharesSchema,
  audit: SourceAuditSchema,
});

export const SourceScorecardRowSchema = SourceQualitySchema.extend({
  sourceId: z.string(),
  organization: z.string().nullable(),
});

export const CorpusQualitySchema = z.strictObject({
  postings: z.number().int().nonnegative(),
  stated: StatedSharesSchema,
  sources: z.number().int().nonnegative(),
  sourcesNotYetAudited: z.number().int().nonnegative(),
  postingsFromSourcesNotYetAudited: ShareSchema.describe(
    "Share of postings from sources no accuracy audit has sampled yet.",
  ),
  latestAudit: z
    .strictObject({
      week: z.string(),
      checkedOn: z.iso.date(),
      errorRate: ShareSchema,
    })
    .nullable(),
  scorecard: z.string().describe("URL of the per-source scorecard."),
});

export const SourceScorecardSchema = z.strictObject({
  snapshotGeneratedAt: z.string(),
  definitions: z.record(z.string(), z.string()),
  corpus: CorpusQualitySchema,
  sources: z.array(SourceScorecardRowSchema),
});
export type SourceScorecard = z.infer<typeof SourceScorecardSchema>;

const DEFINITIONS = {
  pay: "The posting states pay, read from the hiring system or quoted from the posting text. Estimates never count.",
  workMode:
    "On-site, hybrid, or remote is stated in the posting, or classified from it with high confidence.",
  employmentType:
    "Full-time, part-time, temporary, contract, or another type is stated.",
  postedDate: "The source gives its own posting date.",
  shift:
    "The posting states the shift the job works, quoted. Shift differentials and overtime are not shifts.",
  hoursPerWeek: "The posting states the weekly hours, quoted.",
  license:
    "The posting requires a license or certification, quoted. Preferred ones do not count.",
  entryLevel:
    "The posting says it is entry level or that no experience is required, quoted.",
  benefits: "The posting lists at least one benefit it offers, quoted.",
  signOnBonus: "The posting states a sign-on bonus amount, quoted.",
  audit:
    "The newest weekly accuracy audit that sampled this source, comparing sampled postings with the live source.",
} as const;

function statedShares(postings: number, stated: FieldCounts): StatedShares {
  return Object.fromEntries(
    COMPLETENESS_FIELDS.map((field) => [field, share(stated[field], postings)]),
  ) as StatedShares;
}

/** The newest week whose sample included this source. */
export function sourceAudit(
  sourceId: string,
  history: JobsAccuracyHistory,
): SourceAudit {
  for (const week of history.weeks) {
    const source = week.sources.find(
      (candidate) => candidate.sourceId === sourceId,
    );
    if (!source) {
      continue;
    }
    if (source.verified === null || source.withError === null) {
      return {
        status: "sampled-totals-only",
        week: week.week,
        checkedOn: week.checkedOn,
        sampled: source.sampled,
      };
    }
    return {
      status: "audited",
      week: week.week,
      checkedOn: week.checkedOn,
      sampled: source.sampled,
      verified: source.verified,
      withError: source.withError,
      errorRate: source.errorRate,
    };
  }
  return { status: "not-yet-audited" };
}

export function buildSourceScorecard(
  snapshot: Pick<PublishedJobsSnapshot, "generatedAt" | "jobs" | "sourceRuns">,
  history: JobsAccuracyHistory,
  siteUrl = PUBLIC_SITE_URL,
): SourceScorecard {
  const organizations = new Map(
    snapshot.sourceRuns.map((run) => [run.sourceId, run.organization]),
  );
  const completeness = completenessBySource(snapshot.jobs);
  const total = totalCompleteness(completeness);
  const sources = completeness.map((source) => ({
    sourceId: source.sourceId,
    organization: organizations.get(source.sourceId) ?? source.organization,
    postings: source.postings,
    stated: statedShares(source.postings, source.stated),
    audit: sourceAudit(source.sourceId, history),
  }));
  const unaudited = sources.filter(
    (source) => source.audit.status === "not-yet-audited",
  );
  const latest = history.weeks.find((week) => week.status === "published");
  return {
    snapshotGeneratedAt: snapshot.generatedAt,
    definitions: DEFINITIONS,
    corpus: {
      postings: total.postings,
      stated: statedShares(total.postings, total.stated),
      sources: sources.length,
      sourcesNotYetAudited: unaudited.length,
      postingsFromSourcesNotYetAudited: share(
        unaudited.reduce((sum, source) => sum + source.postings, 0),
        total.postings,
      ),
      latestAudit: latest
        ? {
            week: latest.week,
            checkedOn: latest.checkedOn,
            errorRate: latest.errorRate,
          }
        : null,
      scorecard: `${siteUrl}${SOURCE_SCORECARD_PATH}`,
    },
    sources,
  };
}
