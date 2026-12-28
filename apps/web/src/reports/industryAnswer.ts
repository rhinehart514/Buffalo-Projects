import { cappedLimit } from "@buffalo/schema";
import { z } from "zod";

import {
  areaTotals,
  INDUSTRY_EMPLOYMENT_SOURCE,
  industryFigures,
  isUnderNaics,
  REGION_NAME,
  WNY_COUNTY_NAMES,
  type IndustryEmployment,
} from "./industryEmployment";
import { industryEmployment } from "./industryEmploymentLive";

import { matchesWords } from "@/lib/wordMatch";

/** The bureau's jobs by industry: nothing here estimates or fills in a figure. */

const count = z.number().int().min(0);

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
