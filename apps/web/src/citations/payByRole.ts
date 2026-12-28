import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import { CITATION_KIT_PATH, type CitationKit } from "./kit";
import {
  citationDiagrams,
  citationKit,
  citationKitPathFor,
  citationOccupations,
  type CitationDiagrams,
} from "./live";

import { ONET_ATTRIBUTION, socCode } from "@/jobs/occupations";
import { JOBS_DATA_LICENSE_URL } from "@/lib/jsonLd";
import { agentPageUrl } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { matchesWords } from "@/lib/wordMatch";
import type { BuffaloNowProjection } from "@/queries/buffaloNow";
import {
  type JobRoles,
  type JobRoleSummary,
  MIN_PAY_SAMPLE,
  payByRole,
  readJobRoles,
  SUMMARIZED_PAY_PERIODS,
} from "@/queries/jobRoles";
import {
  OCCUPATION_WAGES_DATASET,
  STATE_REGION_COUNTIES,
} from "@/reports/occupationBenchmarks";
import { todayIso } from "@/time/buffaloDate";

/**
 * Pay employers posted, by role, as /jobs/pay counts it, and beside it, never
 * mixed in, what New York State publishes for one occupation.
 */

const count = z.number().int().min(0);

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
  read: () => JobRoles,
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
    csvUrl: `${PUBLIC_SITE_URL}/jobs/pay/pay-by-role.csv`,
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
