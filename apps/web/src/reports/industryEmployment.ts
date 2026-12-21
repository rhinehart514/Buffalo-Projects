import { z } from "zod";

import { WNY_COUNTY_FIPS } from "./marketCoverage";

/**
 * Jobs, establishments and weekly pay by industry in each of the eight WNY
 * counties, exactly as the Bureau of Labor Statistics publishes them in its
 * Quarterly Census of Employment and Wages. `pnpm jobs:industries` writes
 * src/data/industry-employment.json from the bureau's open files, which need
 * no key and are in the public domain.
 *
 * The bureau withholds a county's employment and pay for an industry when a
 * figure could identify one employer. A withheld figure stays withheld here:
 * nothing is estimated, and a regional sum that leaves a county out says which
 * and reads as "at least".
 */

export const INDUSTRY_EMPLOYMENT_SOURCE = {
  id: "bls-qcew",
  name: "BLS Quarterly Census of Employment and Wages",
  url: "https://www.bls.gov/cew/",
} as const;

export const WNY_COUNTY_NAMES = WNY_COUNTY_FIPS.map((county) => county.name);
export const REGION_NAME = "Western New York (8 counties)";

/** A NAICS code as QCEW writes it: 2 to 6 digits, or a sector range ("31-33"). */
const NAICS_CODE = /^(?:\d{2,6}|\d{2}-\d{2})$/u;

const count = z.number().int().nonnegative();

/**
 * One private-sector industry in one county: NAICS code, establishments, then
 * employment in the quarter's third month, average weekly wage in dollars and
 * the change in employment from a year earlier. The last three are null where
 * the bureau withholds them.
 */
const IndustryRowSchema = z.tuple([
  z.string().regex(NAICS_CODE),
  count,
  count.nullable(),
  count.nullable(),
  z.number().int().nullable(),
]);
export type IndustryRow = z.infer<typeof IndustryRowSchema>;

const TotalSchema = z.object({
  establishments: count,
  employment: count,
  avgWeeklyWage: count,
});

export const IndustryEmploymentSchema = z.object({
  retrievedAt: z.iso.datetime(),
  /** The quarter, e.g. "2026-Q1", and the month employment is counted in. */
  period: z.string().regex(/^\d{4}-Q[1-4]$/u),
  referenceMonth: z.string().regex(/^\d{4}-\d{2}$/u),
  /** NAICS code to the bureau's title, without its code prefix. */
  titles: z.record(z.string().regex(NAICS_CODE), z.string().min(1)),
  counties: z.array(
    z.object({
      name: z.enum(WNY_COUNTY_NAMES),
      fips: z.string().regex(/^\d{5}$/u),
      /** Every covered job, then the private and government shares of it. */
      total: TotalSchema,
      private: TotalSchema,
      government: z.object({ establishments: count, employment: count }),
      industries: z.array(IndustryRowSchema),
    }),
  ),
});
export type IndustryEmployment = z.infer<typeof IndustryEmploymentSchema>;

/** How many NAICS digits a code carries; a sector range counts as two. */
export function naicsDigits(code: string): number {
  return code.includes("-") ? 2 : code.length;
}

/** Whether `code` is `parent` or an industry inside it ("3345" is under "31-33"). */
export function isUnderNaics(code: string, parent: string): boolean {
  if (code === parent) {
    return true;
  }
  if (!parent.includes("-")) {
    return !code.includes("-") && code.startsWith(parent);
  }
  const [low, high] = parent.split("-").map(Number) as [number, number];
  const sector = Number(code.slice(0, 2));
  return !code.includes("-") && sector >= low && sector <= high;
}

export type IndustryFigure = {
  naics: string;
  title: string;
  digits: number;
  establishments: number;
  /** Null when every county with the industry has it withheld. */
  employment: number | null;
  /** True when employment leaves out the counties in `withheldIn`. */
  employmentIsFloor: boolean;
  withheldIn: string[];
  /** One county only: an average across counties would be our arithmetic. */
  avgWeeklyWage: number | null;
  /** Null when any county's figure is withheld. */
  employmentChangeFromYearAgo: number | null;
};

/**
 * Industry figures for one county, or summed across all eight. A sum counts
 * only what the bureau disclosed, names the counties it leaves out, and
 * carries no wage.
 */
export function industryFigures(
  data: IndustryEmployment,
  county?: string,
): IndustryFigure[] {
  const counties = county
    ? data.counties.filter((entry) => entry.name === county)
    : data.counties;
  const figures = new Map<string, IndustryFigure>();
  for (const entry of counties) {
    for (const [
      naics,
      establishments,
      employment,
      wage,
      change,
    ] of entry.industries) {
      const figure = figures.get(naics) ?? {
        naics,
        title: data.titles[naics] ?? naics,
        digits: naicsDigits(naics),
        establishments: 0,
        employment: null,
        employmentIsFloor: false,
        withheldIn: [],
        avgWeeklyWage: null,
        employmentChangeFromYearAgo: 0,
      };
      figure.establishments += establishments;
      if (employment === null) {
        figure.withheldIn.push(entry.name);
      } else {
        figure.employment = (figure.employment ?? 0) + employment;
      }
      figure.employmentChangeFromYearAgo =
        change === null || figure.employmentChangeFromYearAgo === null
          ? null
          : figure.employmentChangeFromYearAgo + change;
      if (counties.length === 1) {
        figure.avgWeeklyWage = wage;
      }
      figures.set(naics, figure);
    }
  }
  return [...figures.values()]
    .map((figure) => ({
      ...figure,
      employmentIsFloor:
        figure.employment !== null && figure.withheldIn.length > 0,
    }))
    .sort(
      (a, b) =>
        (b.employment ?? -1) - (a.employment ?? -1) ||
        b.establishments - a.establishments ||
        a.naics.localeCompare(b.naics),
    );
}

/** Covered jobs in the area: all, private and government. */
export function areaTotals(data: IndustryEmployment, county?: string) {
  const counties = county
    ? data.counties.filter((entry) => entry.name === county)
    : data.counties;
  const sum = (pick: (entry: (typeof counties)[number]) => number) =>
    counties.reduce((total, entry) => total + pick(entry), 0);
  return {
    establishments: sum((entry) => entry.total.establishments),
    employment: sum((entry) => entry.total.employment),
    privateEmployment: sum((entry) => entry.private.employment),
    governmentEmployment: sum((entry) => entry.government.employment),
    avgWeeklyWage:
      counties.length === 1 ? counties[0]!.total.avgWeeklyWage : null,
  };
}
