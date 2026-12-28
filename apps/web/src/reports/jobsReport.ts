import { z } from "zod";

import { correctionsFor } from "./corrections";
import { COVERAGE_CSV_PATH } from "./coverageCsv";
import { change, editionCoverage, editionGrowth } from "./editionGrowth";
import { incomparablePreviousEdition, JOBS_EDITIONS } from "./editions";
import { FrameReportSchema } from "./employerFrame";
import type { JobsEdition } from "./jobsEdition";
import { JOBS_EDITIONS_PATH, jobsEditionPath } from "./jobsEditionPaths";
import {
  EMPLOYER_FRAME,
  publishedCoverageByPlace,
  publishedRegionalCoverage,
} from "./regionalCoverageLive";
import type { PulseGroup, PulseSlice, TechPulseEdition } from "./techPulse";
import { TECH_PULSE_EDITIONS } from "./techPulseEditions";
import { techPulsePath } from "./techPulsePaths";

import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import { JOBS_DATA_LICENSE_URL } from "@/lib/jsonLd";
import { agentPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

/**
 * The monthly reports and today's coverage as one answer: the same frozen
 * editions the pages render, never job rows. A report's CSV stays a link; this
 * does not republish postings.
 */

const REPORT_KINDS = ["buffalo-jobs", "tech-hiring", "coverage"] as const;
type ReportKind = (typeof REPORT_KINDS)[number];

/** Group medians over fewer disclosed postings are withheld, as on the page. */
const TECH_GROUP_PAY_SAMPLE = 5;

const count = z.number().int().min(0);
const counts = z.array(z.object({ key: z.string(), count }));

export const getJobsReportInputSchema = z
  .object({
    report: z
      .enum(REPORT_KINDS)
      .default("buffalo-jobs")
      .describe('Which report. "coverage" is today\'s; it has no editions.'),
    edition: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/u, "Use a month as YYYY-MM.")
      .optional()
      .describe(
        "The edition's month, such as 2026-11. Leave it out for the newest; `editions` lists every one.",
      ),
  })
  .strict();

const editionLinkSchema = z.object({
  edition: z.string(),
  monthLabel: z.string(),
  publishedOn: z.string(),
  url: z.url(),
});

const coverageRowSchema = z.object({
  id: z.string(),
  label: z.string(),
  postings: count,
  expectedOpenings: count,
  coverage: z
    .number()
    .nullable()
    .describe("Postings per expected opening; null when none are expected."),
  proxyRate: z.boolean(),
});

const jobsEditionReportSchema = z.object({
  title: z.string(),
  edition: z.string(),
  monthLabel: z.string(),
  publishedOn: z.string(),
  rebuiltOn: z.string(),
  dataAsOf: z
    .string()
    .describe("When the snapshot behind every figure was taken."),
  period: z
    .object({ checkedFrom: z.string(), checkedThrough: z.string() })
    .describe("The days the counted openings were checked at their source."),
  pageUrl: z.url(),
  csvUrl: z.url().describe("Every counted opening as a CSV (CC BY 4.0)."),
  openings: count,
  employerCount: count,
  sourceCount: count,
  carriedForward: count,
  employers: counts.describe("The employers with the most openings."),
  sectors: counts,
  sourceTiers: counts,
  workModes: counts,
  employmentTypes: counts,
  listingAge: z.object({
    withinWeek: count,
    withinMonth: count,
    overMonth: count,
    unknown: count,
  }),
  pay: z
    .object({
      listed: count.describe("Openings whose posting states pay."),
      sources: count.optional(),
      salaried: z.object({
        count,
        medianLow: z.number().nullable(),
        medianHigh: z.number().nullable(),
      }),
      hourly: z.object({
        count,
        medianLow: z.number().nullable(),
        medianHigh: z.number().nullable(),
      }),
    })
    .describe("Only pay the employer posted; nothing estimated."),
  excludedSources: z
    .array(
      z.object({
        organization: z.string(),
        pausedOn: z.string(),
        openings: count,
      }),
    )
    .describe(
      "Sources we stopped reading before publication; every figure leaves their openings out.",
    ),
  likeForLike: z
    .object({
      previousEdition: z.string(),
      sourcesInBoth: count,
      openingsBefore: count,
      openingsAfter: count,
      change: z
        .number()
        .nullable()
        .describe("after / before - 1 on the sources both editions read."),
      sourcesGrew: count,
      sourcesHeld: count,
      sourcesFell: count,
      sourcesAdded: count,
      openingsFromAddedSources: count,
      sourcesDropped: count,
      openingsFromDroppedSources: count,
    })
    .nullable()
    .describe(
      "The change in openings on sources both editions read: the only month-over-month comparison the report makes. Null for the first edition.",
    ),
  notComparableWith: z
    .object({ edition: z.string(), openings: count, sourceCount: count })
    .nullable()
    .describe(
      "The previous edition when it read a different number of sources: its headline figures are not a trend against this one.",
    ),
  marketCoverage: z
    .object({
      estimate: z.literal(true),
      basis: z.string(),
      employmentPeriod: z.string(),
      openingsPeriod: z.string(),
      total: coverageRowSchema,
      groups: z.array(coverageRowSchema),
    })
    .describe(
      "Counted openings against the openings federal statistics imply for the eight WNY counties. An estimate, comparable across editions.",
    ),
  corrections: z.array(z.object({ on: z.string(), text: z.string() })),
});

const pulseGroupSchema = z.object({
  value: z.string().nullable(),
  label: z.string().nullable(),
  active: count,
  opened: count.nullable(),
  closed: count.nullable(),
  disclosedShare: z.number().nullable(),
  medianAnnual: z
    .number()
    .nullable()
    .describe(
      `Median advertised annual pay, rounded to $100; null when fewer than ${TECH_GROUP_PAY_SAMPLE} postings in the group disclosed pay.`,
    ),
});

const pulseSliceSchema = z.object({
  active: count.describe("Postings listed on any day in the period."),
  activeAtEnd: count.describe("Postings listed on the period's last day."),
  movement: z
    .object({
      opened: count,
      reopened: count,
      closed: count,
      onboarded: count.describe(
        "Already listed when their source was first read; not counted as opened.",
      ),
    })
    .nullable()
    .describe("Whole-period totals; null in the baseline edition."),
  pay: z.object({
    disclosedShare: z.number().nullable(),
    medianAnnual: z.number().nullable(),
  }),
  employers: z.array(pulseGroupSchema),
  occupations: z.array(pulseGroupSchema),
  seniority: z.array(pulseGroupSchema),
  workModes: z.array(pulseGroupSchema),
});

const techEditionReportSchema = z.object({
  title: z.string(),
  edition: z.string(),
  kind: z.enum(["baseline", "monthly"]),
  monthLabel: z.string(),
  publishedOn: z.string(),
  rebuiltOn: z.string(),
  period: z.object({ from: z.string(), to: z.string() }),
  dataAsOf: z.string().describe("The newest snapshot the edition reads."),
  days: count,
  observedDays: count,
  pageUrl: z.url(),
  csvUrl: z.url(),
  coding: z
    .object({ tech: count, other: count, uncoded: count })
    .describe(
      "Postings by O*NET-SOC occupation coding: tech, other occupations, and not yet coded.",
    ),
  tech: pulseSliceSchema,
  all: pulseSliceSchema,
  sourceCount: count,
  employerCount: count,
  corrections: z.array(z.object({ on: z.string(), text: z.string() })),
});

const reportSourcesSchema = z.array(
  z.object({ name: z.string(), url: z.url().nullable() }),
);

const placeRowSchema = z.object({
  postings: count.describe("Open postings Buffalo Projects lists there."),
  expectedOpenings: count
    .nullable()
    .describe("Null where the bureau withholds the jobs it rests on."),
  coverage: z
    .number()
    .nullable()
    .describe("Postings per expected opening, never a share of hires."),
});

const coverageReportSchema = z.object({
  asOf: z.string(),
  pageUrl: z.url(),
  csvUrl: z.url(),
  counties: z.array(
    placeRowSchema.extend({
      county: z.string(),
      industries: z.array(
        placeRowSchema.extend({ id: z.string(), label: z.string() }),
      ),
    }),
  ),
  countyNotStated: count.describe("Postings that name no town."),
  industries: z
    .array(placeRowSchema.extend({ id: z.string(), label: z.string() }))
    .describe("Across all eight counties."),
  employers: FrameReportSchema.describe(
    "Every employer open lists hold: how many post jobs online, how many are read, an estimate of how many the lists miss, and why the rest are unread.",
  ),
  method: z.array(z.string()),
  limits: z.array(z.string()),
});

export const getJobsReportOutputSchema = z.object({
  report: z.enum(REPORT_KINDS),
  latest: z
    .boolean()
    .describe("True when this is the newest edition of the report."),
  jobs: jobsEditionReportSchema
    .nullable()
    .optional()
    .describe(
      'The edition, for report "buffalo-jobs"; null for an unknown month.',
    ),
  techHiring: techEditionReportSchema
    .nullable()
    .optional()
    .describe(
      'The edition, for report "tech-hiring"; null for an unknown month.',
    ),
  coverage: coverageReportSchema.optional().describe('For report "coverage".'),
  editions: z
    .array(editionLinkSchema)
    .describe("Every published edition of this report, newest first."),
  sources: reportSourcesSchema,
  license: z.url(),
  guidance: z.string(),
});

function round100(value: number | null): number | null {
  return value === null ? null : Math.round(value / 100) * 100;
}

function siteUrl(path: string): string {
  return `${PUBLIC_SITE_URL}${path}`;
}

function jobsEditionReport(
  edition: JobsEdition,
): z.infer<typeof jobsEditionReportSchema> {
  const growth = editionGrowth(edition, JOBS_EDITIONS);
  const coverage = editionCoverage(edition);
  const incomparable = incomparablePreviousEdition(edition);
  const row = (entry: (typeof coverage)["total"]) => ({
    id: entry.id,
    label: entry.label,
    postings: entry.postings,
    expectedOpenings: entry.expectedOpenings,
    coverage: entry.coverage,
    proxyRate: entry.proxyRate,
  });
  return {
    title: `Buffalo jobs report: ${edition.monthLabel}`,
    edition: edition.edition,
    monthLabel: edition.monthLabel,
    publishedOn: edition.publishedOn,
    rebuiltOn: edition.rebuiltOn,
    dataAsOf: edition.snapshotGeneratedAt,
    period: {
      checkedFrom: edition.checkedFrom,
      checkedThrough: edition.checkedThrough,
    },
    pageUrl: agentPageUrl(jobsEditionPath(edition.edition)),
    csvUrl: siteUrl(`/reports/${edition.slug}.csv`),
    openings: edition.openings,
    employerCount: edition.employerCount,
    sourceCount: edition.sourceCount,
    carriedForward: edition.carriedForward,
    employers: edition.employers,
    sectors: edition.sectors,
    sourceTiers: edition.sourceTiers,
    workModes: edition.workModes,
    employmentTypes: edition.employmentTypes,
    listingAge: edition.listingAge,
    pay: edition.pay,
    excludedSources: edition.excludedSources ?? [],
    likeForLike: growth
      ? {
          previousEdition: growth.previous.edition,
          sourcesInBoth: growth.matched.length,
          openingsBefore: growth.matchedBefore,
          openingsAfter: growth.matchedAfter,
          change: change(growth.matchedBefore, growth.matchedAfter),
          sourcesGrew: growth.grew,
          sourcesHeld: growth.held,
          sourcesFell: growth.fell,
          sourcesAdded: growth.added.length,
          openingsFromAddedSources: growth.addedOpenings,
          sourcesDropped: growth.dropped.length,
          openingsFromDroppedSources: growth.droppedOpenings,
        }
      : null,
    notComparableWith: incomparable
      ? {
          edition: incomparable.edition,
          openings: incomparable.openings,
          sourceCount: incomparable.sourceCount,
        }
      : null,
    marketCoverage: {
      estimate: true,
      basis:
        "Expected openings = jobs × rate ÷ (1 − rate), from BLS Quarterly Census of Employment and Wages employment in the eight WNY counties and the national JOLTS openings rate for each industry. National rates stand in for regional ones; groups marked proxyRate borrow a broader industry's rate.",
      employmentPeriod: coverage.employmentPeriod,
      openingsPeriod: coverage.openingsPeriod,
      total: row(coverage.total),
      groups: coverage.groups.map(row),
    },
    corrections: correctionsFor(edition.publishedOn).map(({ on, text }) => ({
      on,
      text,
    })),
  };
}

function pulseGroup(group: PulseGroup): z.infer<typeof pulseGroupSchema> {
  const disclosed = Math.round((group.disclosedShare ?? 0) * group.active);
  return {
    ...group,
    medianAnnual:
      disclosed >= TECH_GROUP_PAY_SAMPLE ? round100(group.medianAnnual) : null,
  };
}

function pulseSlice(slice: PulseSlice): z.infer<typeof pulseSliceSchema> {
  return {
    active: slice.active,
    activeAtEnd: slice.activeAtEnd,
    movement: slice.movement,
    pay: {
      disclosedShare: slice.pay.disclosedShare,
      medianAnnual: round100(slice.pay.medianAnnual),
    },
    employers: slice.employers.map(pulseGroup),
    occupations: slice.occupations.map(pulseGroup),
    seniority: slice.seniority.map(pulseGroup),
    workModes: slice.workModes.map(pulseGroup),
  };
}

function techEditionReport(
  edition: TechPulseEdition,
): z.infer<typeof techEditionReportSchema> {
  const name =
    edition.kind === "baseline"
      ? `${edition.monthLabel} baseline edition`
      : `${edition.monthLabel} edition`;
  return {
    title: `WNY tech hiring: ${name}`,
    edition: edition.edition,
    kind: edition.kind,
    monthLabel: edition.monthLabel,
    publishedOn: edition.publishedOn,
    rebuiltOn: edition.rebuiltOn,
    period: edition.period,
    dataAsOf: edition.snapshotAt,
    days: edition.days,
    observedDays: edition.observedDays,
    pageUrl: agentPageUrl(techPulsePath(edition)),
    csvUrl: siteUrl(`/reports/tech-hiring-pulse-${edition.edition}.csv`),
    coding: edition.coding,
    tech: pulseSlice(edition.tech),
    all: pulseSlice(edition.all),
    sourceCount: edition.coverage.sources,
    employerCount: edition.coverage.employers.length,
    corrections: correctionsFor(edition.publishedOn).map(({ on, text }) => ({
      on,
      text,
    })),
  };
}

const JOBS_REPORT_SOURCES = [
  {
    name: "Employer career sites and public job boards Buffalo Projects reads, each opening checked at its source",
    url: siteUrl("/methodology/jobs-and-events"),
  },
  {
    name: "BLS Quarterly Census of Employment and Wages (expected openings)",
    url: "https://www.bls.gov/cew/",
  },
  {
    name: "BLS Job Openings and Labor Turnover Survey (expected openings)",
    url: "https://www.bls.gov/jlt/",
  },
];

const TECH_REPORT_SOURCES = [
  {
    name: "The committed Buffalo Projects job history: every posting placed in Western New York, by day",
    url: siteUrl("/methodology/jobs-and-events"),
  },
  { name: ONET_ATTRIBUTION, url: "https://www.onetcenter.org/database.html" },
];

function jobsReport(edition: string | undefined) {
  const found = edition
    ? (JOBS_EDITIONS.find((entry) => entry.edition === edition) ?? null)
    : (JOBS_EDITIONS[0] ?? null);
  return {
    report: "buffalo-jobs" as const,
    latest: found !== null && found === JOBS_EDITIONS[0],
    jobs: found ? jobsEditionReport(found) : null,
    editions: JOBS_EDITIONS.map((entry) => ({
      edition: entry.edition,
      monthLabel: entry.monthLabel,
      publishedOn: entry.publishedOn,
      url: agentPageUrl(jobsEditionPath(entry.edition)),
    })),
    sources: JOBS_REPORT_SOURCES,
    license: JOBS_DATA_LICENSE_URL,
    guidance: `Cite the edition's pageUrl and month. The newest edition is always at ${siteUrl(JOBS_EDITIONS_PATH)}. Openings are postings listed when checked, not hires, and only from the sources read; say so, and use likeForLike, not the headline counts, for a change between months.`,
  };
}

function techReport(edition: string | undefined) {
  const found = edition
    ? (TECH_PULSE_EDITIONS.find((entry) => entry.edition === edition) ?? null)
    : (TECH_PULSE_EDITIONS[0] ?? null);
  return {
    report: "tech-hiring" as const,
    latest: found !== null && found === TECH_PULSE_EDITIONS[0],
    techHiring: found ? techEditionReport(found) : null,
    editions: TECH_PULSE_EDITIONS.map((entry) => ({
      edition: entry.edition,
      monthLabel: entry.monthLabel,
      publishedOn: entry.publishedOn,
      url: agentPageUrl(techPulsePath(entry)),
    })),
    sources: TECH_REPORT_SOURCES,
    license: JOBS_DATA_LICENSE_URL,
    guidance:
      "Cite the edition's pageUrl and month. Tech postings are those whose O*NET-SOC occupation is a computer occupation or tech-enabled; figures are advertised postings and pay ranges, not hires or wages paid. The baseline edition reports no movement.",
  };
}

function coverageReport(snapshot: PublishedJobsSnapshot, now: Date) {
  const regional = publishedRegionalCoverage(now, snapshot);
  const { counties, countyNotStated } = publishedCoverageByPlace(now, snapshot);
  return {
    report: "coverage" as const,
    latest: true,
    coverage: {
      asOf: regional.asOf,
      pageUrl: agentPageUrl("/data/jobs#coverage"),
      csvUrl: siteUrl(COVERAGE_CSV_PATH),
      counties,
      countyNotStated,
      industries: regional.industries.map(
        ({ id, label, postings, expectedOpenings, coverage }) => ({
          id,
          label,
          postings,
          expectedOpenings,
          coverage,
        }),
      ),
      employers: EMPLOYER_FRAME,
      method: regional.method,
      limits: regional.limits,
    },
    editions: [],
    sources: [
      ...regional.sources,
      ...EMPLOYER_FRAME.lists.map(({ name, url }) => ({ name, url })),
    ].map(({ name, url }) => ({ name, url })),
    license: JOBS_DATA_LICENSE_URL,
    guidance:
      "Cite pageUrl and asOf. Expected openings and the number of employers the lists miss are estimates; say so. Coverage is postings listed per expected opening, not a share of hires. An employer the lists hold may be one self-employed person.",
  };
}

export async function readJobsReport(
  input: { report: ReportKind; edition?: string | undefined },
  now: Date,
) {
  if (input.report === "coverage") {
    return coverageReport(await readJobsSnapshot(), now);
  }
  return input.report === "tech-hiring"
    ? techReport(input.edition)
    : jobsReport(input.edition);
}
