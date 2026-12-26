import { cappedLimit } from "@buffalo/schema";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

import { CITATION_KIT_PATH, type CitationKit } from "@/citations/kit";
import {
  citationDiagrams,
  citationKit,
  citationKitPathFor,
  citationOccupations,
  type CitationDiagrams,
} from "@/citations/live";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { ONET_ATTRIBUTION, socCode } from "@/jobs/occupations";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import { JOBS_DATA_LICENSE_URL } from "@/lib/jsonLd";
import { agentPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { matchesWords } from "@/lib/wordMatch";
import {
  type BuffaloNowProjection,
  readBuffaloNowProjection,
} from "@/queries/buffaloNow";
import {
  listJobRoles,
  MIN_PAY_SAMPLE,
  payByRole,
  SUMMARIZED_PAY_PERIODS,
  type JobRoleSummary,
} from "@/queries/jobRoles";
import { correctionsFor } from "@/reports/corrections";
import { COVERAGE_CSV_PATH } from "@/reports/coverageCsv";
import {
  change,
  editionCoverage,
  editionGrowth,
} from "@/reports/editionGrowth";
import { incomparablePreviousEdition, JOBS_EDITIONS } from "@/reports/editions";
import { FrameReportSchema } from "@/reports/employerFrame";
import {
  areaTotals,
  INDUSTRY_EMPLOYMENT_SOURCE,
  industryFigures,
  isUnderNaics,
  REGION_NAME,
  WNY_COUNTY_NAMES,
  type IndustryEmployment,
} from "@/reports/industryEmployment";
import { industryEmployment } from "@/reports/industryEmploymentLive";
import type { JobsEdition } from "@/reports/jobsEdition";
import {
  JOBS_EDITIONS_PATH,
  jobsEditionPath,
} from "@/reports/jobsEditionPaths";
import {
  OCCUPATION_WAGES_DATASET,
  STATE_REGION_COUNTIES,
} from "@/reports/occupationBenchmarks";
import {
  EMPLOYER_FRAME,
  publishedCoverageByPlace,
  publishedRegionalCoverage,
} from "@/reports/regionalCoverageLive";
import type {
  PulseGroup,
  PulseSlice,
  TechPulseEdition,
} from "@/reports/techPulse";
import { TECH_PULSE_EDITIONS } from "@/reports/techPulseEditions";
import { techPulsePath } from "@/reports/techPulsePaths";
import { todayIso } from "@/time/buffaloDate";

/**
 * The monthly reports, the posted-pay table and the bureau's jobs by industry
 * as MCP reads: the same frozen editions and the same pay summary the pages
 * render, never job rows. A report's CSV stays a link; these tools do not
 * republish postings.
 */

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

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

function coverageReport(snapshot: PublishedJobsSnapshot) {
  const now = new Date();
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

export async function readJobsReport(input: {
  report: ReportKind;
  edition?: string | undefined;
}) {
  if (input.report === "coverage") {
    return coverageReport(await readJobsSnapshot());
  }
  return input.report === "tech-hiring"
    ? techReport(input.edition)
    : jobsReport(input.edition);
}

const occupationFiguresSchema = z.object({
  socCode: z.string(),
  title: z.string(),
  pageUrl: z.url().describe("The occupation's page of figures to cite."),
  asOf: z
    .string()
    .describe("The Buffalo date Buffalo Projects' posting counts were read."),
  openings: count.describe(
    "Open postings Buffalo Projects read for it; 0 means the state's figures only.",
  ),
  postingsWithPay: count,
  paragraph: z
    .string()
    .describe("The page's paragraph, ready to quote with its sources."),
  state: z
    .object({
      area: z.string(),
      counties: z.array(z.string()),
      employment: count
        .nullable()
        .describe(
          "Jobs the state counts; null where it withholds the estimate.",
        ),
      medianWage: z
        .number()
        .nullable()
        .describe("Annual median wage, dollars."),
      entryWage: z
        .number()
        .nullable()
        .describe("Mean of the lowest third of wages, dollars a year."),
      experiencedWage: z
        .number()
        .nullable()
        .describe("Mean of the upper two thirds, dollars a year."),
      projection: z
        .object({
          baseYear: z.number().int(),
          projectedYear: z.number().int(),
          base: count,
          projected: count,
          changePercent: z.number(),
          annualOpenings: count.describe(
            "Openings a year from growth and from people leaving the occupation.",
          ),
        })
        .nullable(),
    })
    .describe(
      "New York State Department of Labor figures for its Western New York region (five counties; Buffalo Projects reads eight, so never divide one by the other).",
    ),
  figures: z.array(
    z.object({ label: z.string(), value: z.string(), source: z.string() }),
  ),
  sources: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      citation: z.string(),
      url: z.url(),
    }),
  ),
});

const occupationResultSchema = z
  .object({
    occupations: z.array(occupationFiguresSchema),
    totalMatching: count,
    indexUrl: z.url(),
    license: z.url(),
  })
  .describe(
    "With occupation: what New York State publishes for it in Western New York, with its sources. rows are only employer-posted pay.",
  );

/* ---- Pay by role ---------------------------------------------------------- */

export const getPayByRoleInputSchema = z
  .object({
    role: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .optional()
      .describe(
        'Words from the role\'s O*NET title ("registered nurses", "software developers"), its role page slug, or its O*NET-SOC or SOC code ("29-1141"). Every word must match. Leave it out for every role.',
      ),
    period: z
      .enum(SUMMARIZED_PAY_PERIODS)
      .optional()
      .describe(
        '"hour" or "year". Hourly and yearly pay are never mixed or converted.',
      ),
    occupation: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .optional()
      .describe(
        'Also return the state\'s own figures for one occupation: a SOC code ("29-1141") or words from its title ("registered nurses"). Every word must match. Unless role is set, rows narrow to the same occupation.',
      ),
    occupationLimit: z
      .number()
      .int()
      .min(1)
      .max(10)
      .optional()
      .describe(
        "Occupations to return when words match several, default 5, at most 10.",
      ),
    limit: cappedLimit(100, 25).describe(
      "Rows per page: default 25, most 100.",
    ),
    offset: z
      .number()
      .int()
      .min(0)
      .max(5000)
      .default(0)
      .describe("pagination.nextOffset from the previous page."),
  })
  .strict();

const payRowSchema = z.object({
  role: z.string().describe("The O*NET-SOC occupation title."),
  onetSocCode: z.string(),
  socCode: z.string(),
  roleUrl: z.url().describe("The role's openings on Buffalo Projects."),
  period: z.enum(SUMMARIZED_PAY_PERIODS),
  postingsWithPay: count,
  employers: count.describe("Employers behind those postings."),
  lowestPosted: z.number(),
  typicalLow: z
    .number()
    .describe("Median of each posting's low end (the page's typical range)."),
  typicalHigh: z.number().describe("Median of each posting's high end."),
  highestPosted: z.number(),
});

export const getPayByRoleOutputSchema = z.object({
  rows: z.array(payRowSchema),
  pagination: z.object({
    offset: count,
    limit: z.number().int().min(1),
    nextOffset: count.nullable(),
    totalMatching: count,
  }),
  checkedAt: z.string().describe("The newest source check behind the figures."),
  asOf: z.string().describe("checkedAt as a Buffalo calendar date."),
  pageUrl: z.url(),
  csvUrl: z.url(),
  minimumPostings: z
    .number()
    .int()
    .describe(
      "A role and period appear only with at least this many current postings that state pay.",
    ),
  method: z.string(),
  occupationSource: z.string(),
  license: z.url(),
  occupation: occupationResultSchema.optional(),
});

function matchesRole(role: JobRoleSummary, query: string): boolean {
  const trimmed = query.trim();
  if (trimmed === role.code || trimmed === role.socCode) {
    return true;
  }
  return matchesWords(
    [role.title, role.name, role.slug.replaceAll("-", " ")],
    trimmed.replaceAll("-", " "),
  );
}

export function readPayByRole(
  input: z.infer<typeof getPayByRoleInputSchema>,
  read: () => {
    roles: readonly JobRoleSummary[];
    checkedAt: string;
  },
  readOccupation: (
    occupation: string,
    limit: number,
  ) => z.infer<typeof occupationResultSchema>,
): z.infer<typeof getPayByRoleOutputSchema> {
  const { roles, checkedAt } = read();
  // An occupation without a role narrows rows to the same occupation; its
  // state figures ride under their own key and are never merged into a row.
  const roleQuery = input.role ?? input.occupation;
  const matching = payByRole(roles).filter(
    ({ role, pay }) =>
      (!input.period || pay.period === input.period) &&
      (!roleQuery || matchesRole(role, roleQuery)),
  );
  const end = input.offset + input.limit;
  return {
    rows: matching.slice(input.offset, end).map(({ role, pay }) => ({
      role: role.title,
      onetSocCode: role.code,
      socCode: role.socCode,
      roleUrl: agentPageUrl(role.path),
      period: pay.period,
      postingsWithPay: pay.postings,
      employers: pay.employers,
      lowestPosted: pay.low,
      typicalLow: pay.medianLow,
      typicalHigh: pay.medianHigh,
      highestPosted: pay.high,
    })),
    pagination: {
      offset: input.offset,
      limit: input.limit,
      nextOffset: end < matching.length ? end : null,
      totalMatching: matching.length,
    },
    checkedAt,
    asOf: todayIso(new Date(checkedAt)),
    pageUrl: agentPageUrl("/jobs/pay"),
    csvUrl: siteUrl("/jobs/pay/pay-by-role.csv"),
    minimumPostings: MIN_PAY_SAMPLE,
    method:
      "Only pay employers wrote into their current postings: hourly and yearly kept apart, nothing estimated or converted. The typical range runs from the median of each posting's low end to the median of its high end. Each posting counts once. Postings with no pay, or pay by the day, week, month or course, are left out. Roles come from the O*NET-SOC occupation a model coded from each posting, and only part of the index is coded.",
    occupationSource: ONET_ATTRIBUTION,
    license: JOBS_DATA_LICENSE_URL,
    occupation: input.occupation
      ? readOccupation(input.occupation, input.occupationLimit ?? 5)
      : undefined,
  };
}

/** The kits a request names: one code, or every occupation whose title has the words. */
export function readOccupationFigures(
  occupation: string,
  limit: number,
  read: {
    kit: (code: string) => CitationKit | null;
    diagrams: (code: string) => CitationDiagrams | null;
    occupations: () => readonly { socCode: string; title: string }[];
    pathFor: (soc: string) => string | null;
  },
): z.infer<typeof occupationResultSchema> {
  const query = occupation.trim();
  // A code the state reports combined (31-1121) is read under its group's line.
  const coded = /^\d{2}-\d{4}(?:\.\d{2})?$/u.test(query)
    ? (read.pathFor(socCode(query))?.slice(CITATION_KIT_PATH.length + 1) ??
      null)
    : null;
  const codes = coded
    ? [coded]
    : read
        .occupations()
        .filter((candidate) => matchesWords([candidate.title], query))
        .map((candidate) => candidate.socCode);
  const kits = codes.slice(0, limit).flatMap((code) => {
    const kit = read.kit(code);
    const diagrams = read.diagrams(code);
    if (!kit || !diagrams) {
      return [];
    }
    const { benchmark, years } = diagrams;
    return [
      {
        socCode: kit.socCode,
        title: kit.title,
        pageUrl: agentPageUrl(kit.path),
        asOf: kit.asOf,
        openings: kit.openings,
        postingsWithPay: kit.postingsWithPay,
        paragraph: kit.paragraph,
        state: {
          area: OCCUPATION_WAGES_DATASET.area,
          counties: [...STATE_REGION_COUNTIES],
          employment: benchmark.employment,
          medianWage: benchmark.medianWage,
          entryWage: benchmark.entryWage,
          experiencedWage: benchmark.experiencedWage,
          projection: benchmark.projection
            ? {
                baseYear: years.base,
                projectedYear: years.projected,
                ...benchmark.projection,
              }
            : null,
        },
        figures: kit.figures.map((figure) => ({ ...figure })),
        sources: kit.sources.map((source) => ({ ...source })),
      },
    ];
  });
  return {
    occupations: kits,
    totalMatching: codes.length,
    indexUrl: agentPageUrl(CITATION_KIT_PATH),
    license: JOBS_DATA_LICENSE_URL,
  };
}

/* ---- Employment by industry ---------------------------------------------- */

const NAICS_QUERY = /^(?:\d{2,6}|\d{2}-\d{2})$/u;

export const getIndustryEmploymentInputSchema = z
  .object({
    industry: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .optional()
      .describe(
        'A NAICS code ("62", "31-33", "3345") with the industries inside it, or title words.',
      ),
    county: z
      .enum(WNY_COUNTY_NAMES)
      .optional()
      .describe("One county; omit for all eight summed."),
    digits: z
      .number()
      .int()
      .min(2)
      .max(6)
      .optional()
      .describe("NAICS detail, 2 (sectors) to 6. Default 2 with no industry."),
    limit: cappedLimit(100, 25),
    offset: z.number().int().min(0).max(5000).default(0),
  })
  .strict();

export const getIndustryEmploymentOutputSchema = z.object({
  area: z.string(),
  counties: z.array(z.string()),
  period: z.string(),
  /** The month employment is counted in: the quarter's third. */
  referenceMonth: z.string(),
  totals: z.object({
    establishments: count,
    employment: count.describe("Every covered job, private and government."),
    privateEmployment: count,
    governmentEmployment: count,
    avgWeeklyWage: z
      .number()
      .nullable()
      .describe("Dollars a week, all covered jobs. One county only."),
  }),
  rows: z.array(
    z.object({
      naics: z.string(),
      title: z.string(),
      digits: z.number().int(),
      establishments: count,
      employment: count
        .nullable()
        .describe(
          "Private-sector jobs. Null when the bureau withholds it in every county that has the industry.",
        ),
      employmentIsFloor: z
        .boolean()
        .describe(
          'True when the sum leaves out the counties in withheldIn: say "at least".',
        ),
      withheldIn: z
        .array(z.string())
        .describe("Counties where the bureau withholds this industry."),
      avgWeeklyWage: z
        .number()
        .nullable()
        .describe("Dollars a week. One county only, and null when withheld."),
      employmentChangeFromYearAgo: z
        .number()
        .int()
        .nullable()
        .describe("Jobs gained or lost since the same month a year earlier."),
    }),
  ),
  pagination: z.object({
    offset: count,
    limit: z.number().int().min(1),
    nextOffset: count.nullable(),
    totalMatching: count,
  }),
  /** County-industry figures the bureau withholds, of those it lists. */
  withheld: z.object({ rows: count, of: count }),
  method: z.string(),
  source: z.object({
    name: z.string(),
    url: z.url(),
    citation: z.string(),
    retrievedAt: z.string(),
  }),
});

export function readIndustryEmployment(
  input: z.infer<typeof getIndustryEmploymentInputSchema>,
  data: IndustryEmployment = industryEmployment(),
): z.infer<typeof getIndustryEmploymentOutputSchema> {
  const query = input.industry?.trim();
  const digits = input.digits ?? (query ? undefined : 2);
  const matching = industryFigures(data, input.county).filter(
    (figure) =>
      (digits === undefined || figure.digits === digits) &&
      (!query ||
        (NAICS_QUERY.test(query)
          ? isUnderNaics(figure.naics, query)
          : matchesWords([figure.title], query))),
  );
  const counties = data.counties.filter(
    (county) => !input.county || county.name === input.county,
  );
  const listed = counties.flatMap((county) => county.industries);
  const end = input.offset + input.limit;
  const [year, quarter] = data.period.split("-Q");
  return {
    area: input.county ? `${input.county} County, New York` : REGION_NAME,
    counties: counties.map((county) => county.name),
    period: data.period,
    referenceMonth: data.referenceMonth,
    totals: areaTotals(data, input.county),
    rows: matching.slice(input.offset, end),
    pagination: {
      offset: input.offset,
      limit: input.limit,
      nextOffset: end < matching.length ? end : null,
      totalMatching: matching.length,
    },
    withheld: {
      rows: listed.filter((row) => row[2] === null).length,
      of: listed.length,
    },
    method:
      "Counts of jobs covered by unemployment insurance, as the Bureau of Labor Statistics publishes them for each county: nothing is estimated or filled in. Industry rows are private-sector jobs by NAICS code; government jobs are in totals only. The bureau withholds a county's jobs and pay for an industry when a figure could identify one employer, and still lists its establishments. A sum across counties counts only disclosed figures and names the counties it leaves out in withheldIn, so read it as at least that many. Employment is for the third month of the quarter. These are jobs held, not open postings: use search_jobs and get_jobs_report for hiring.",
    source: {
      name: INDUSTRY_EMPLOYMENT_SOURCE.name,
      url: INDUSTRY_EMPLOYMENT_SOURCE.url,
      citation: `U.S. Bureau of Labor Statistics, Quarterly Census of Employment and Wages, ${year} quarter ${quarter}, county files for ${counties.map((county) => county.name).join(", ")} (New York).`,
      retrievedAt: data.retrievedAt,
    },
  };
}

/** The same role list /jobs/pay reads: current openings, newest check. */
function readJobRoles(projection: BuffaloNowProjection) {
  let newestCheck: string | undefined;
  for (const job of projection.data.jobs) {
    if (newestCheck === undefined || job.checkedAt > newestCheck) {
      newestCheck = job.checkedAt;
    }
  }
  return {
    roles: listJobRoles(projection),
    checkedAt: newestCheck ?? projection.generatedAt,
  };
}

/** get_pay_by_role, read from what is published now. */
export function publishedPayByRole(
  input: z.infer<typeof getPayByRoleInputSchema>,
  projection: BuffaloNowProjection,
): z.infer<typeof getPayByRoleOutputSchema> {
  return readPayByRole(
    input,
    () => readJobRoles(projection),
    (occupation, limit) =>
      readOccupationFigures(occupation, limit, {
        kit: (code) => citationKit(code, projection),
        diagrams: citationDiagrams,
        occupations: () => citationOccupations(projection),
        pathFor: citationKitPathFor,
      }),
  );
}

function jsonResult<T extends object>(result: T) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(result) }],
    structuredContent: result,
  };
}

/** Register the report and pay reads on the public server. */
export function registerReportsMcpTools(server: McpServer): void {
  server.registerTool(
    "get_jobs_report",
    {
      title: "Get a Buffalo jobs report edition",
      description:
        'The numbers in a report, as its page shows them, with its period, sources, page URL and CSV link. report "buffalo-jobs" (default) is the monthly WNY jobs report: openings, employers, sectors, posted pay, listing age, like-for-like change, and coverage against federal estimates. report "tech-hiring" is the monthly WNY tech hiring edition: all and tech postings by employer, occupation, seniority and work mode, opened and closed totals and advertised pay. report "coverage" is how much of WNY hiring we read today, by county and industry.',
      inputSchema: getJobsReportInputSchema,
      outputSchema: getJobsReportOutputSchema,
      annotations: READ_ONLY,
    },
    async (input) => jsonResult(await readJobsReport(input)),
  );

  server.registerTool(
    "get_pay_by_role",
    {
      title: "Get posted pay by role in Buffalo",
      description:
        "Pay Buffalo and WNY employers posted in current openings, by role: for each role and pay period (hourly or yearly, never mixed), the postings and employers behind it, the lowest and highest posted amounts and the typical range, as of the date checked. Only employer-posted pay, never estimated; a role appears only with at least five postings that state pay. Pass occupation to also get what New York State publishes for that occupation in its Western New York region (employment, median, entry and experienced wages, the ten-year outlook and openings a year), under occupation, each source cited and never blended with posted pay.",
      inputSchema: getPayByRoleInputSchema,
      outputSchema: getPayByRoleOutputSchema,
      annotations: READ_ONLY,
    },
    async (input) =>
      jsonResult(publishedPayByRole(input, await readBuffaloNowProjection())),
  );

  server.registerTool(
    "get_industry_employment",
    {
      title: "Get jobs by industry in Western New York",
      description:
        "Jobs, establishments and average weekly pay by NAICS industry in the eight WNY counties, from the Bureau of Labor Statistics each quarter, with the change in jobs from a year earlier. Nothing is estimated: a figure the bureau withholds is null and its county named, and a sum that leaves one out is a floor. Jobs held, not openings.",
      inputSchema: getIndustryEmploymentInputSchema,
      outputSchema: getIndustryEmploymentOutputSchema,
      annotations: READ_ONLY,
    },
    (input) => jsonResult(readIndustryEmployment(input)),
  );
}
