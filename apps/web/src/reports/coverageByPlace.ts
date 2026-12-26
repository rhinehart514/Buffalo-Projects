import {
  isUnderNaics,
  naicsDigits,
  type IndustryEmployment,
} from "./industryEmployment";
import {
  BENCHMARK_INDUSTRIES,
  COVERAGE_GROUPS,
  impliedOpenings,
  type LaborBenchmarks,
} from "./marketCoverage";

import type { Sector } from "@/jobs/schema";
import { WNY_COUNTIES, type WnyCounty } from "@/places/wnyMunicipalities";

/**
 * Open postings against the openings public data implies, for each county and
 * for each industry inside it. The arithmetic is `marketCoverage`'s, on the
 * county figures the Bureau of Labor Statistics discloses. Where it withholds
 * an industry's jobs in a county, the expected openings are null, never a
 * guess.
 */
export interface PlacedPosting {
  county: WnyCounty | null;
  sector: Sector;
}

interface PlaceRow {
  postings: number;
  /** Null when the bureau withholds the jobs it would rest on. */
  expectedOpenings: number | null;
  /** Postings per expected opening. */
  coverage: number | null;
}

export interface CountyCoverage extends PlaceRow {
  county: WnyCounty;
  industries: (PlaceRow & { id: string; label: string })[];
}

export interface CoverageByPlace {
  counties: CountyCoverage[];
  /** WNY postings whose town is not stated, in no county's count. */
  countyNotStated: number;
}

type County = IndustryEmployment["counties"][number];
type Part = (typeof COVERAGE_GROUPS)[number]["parts"][number];

/** Filled jobs behind one part of a group in one county; null if withheld. */
function jobsIn(county: County, industry: Part["industry"]): number | null {
  if (industry === "government") {
    return county.government.employment;
  }
  const { naics } = BENCHMARK_INDUSTRIES[industry];
  const row = county.industries.find(([code]) => code === naics);
  if (row) {
    return row[2];
  }
  // No row means no such employer, unless a narrower row says otherwise.
  return county.industries.some(
    ([code]) =>
      naicsDigits(code) > naicsDigits(naics) && isUnderNaics(code, naics),
  )
    ? null
    : 0;
}

function placeRow(postings: number, expected: number | null): PlaceRow {
  return {
    postings,
    expectedOpenings: expected === null ? null : Math.round(expected),
    coverage: expected ? Math.round((postings / expected) * 1000) / 1000 : null,
  };
}

export function coverageByPlace(
  employment: IndustryEmployment,
  { openings }: LaborBenchmarks,
  postings: readonly PlacedPosting[],
): CoverageByPlace {
  const rate = (series: string): number => {
    const value = openings.ratePercent[series];
    if (value === undefined) {
      throw new Error(`Labor benchmarks lack JOLTS series ${series}`);
    }
    return value;
  };
  return {
    counties: WNY_COUNTIES.map((name) => {
      const county = employment.counties.find((entry) => entry.name === name);
      if (!county) {
        throw new Error(`Industry employment lacks ${name} County`);
      }
      const here = postings.filter((posting) => posting.county === name);
      return {
        county: name,
        ...placeRow(
          here.length,
          impliedOpenings(county.total.employment, rate("JTSJOR")),
        ),
        industries: COVERAGE_GROUPS.map((group) => {
          const expected = group.parts.reduce<number | null>((sum, part) => {
            const jobs = jobsIn(county, part.industry);
            return sum === null || jobs === null
              ? null
              : sum + impliedOpenings(jobs, rate(part.series));
          }, 0);
          return {
            id: group.id,
            label: group.label,
            ...placeRow(
              here.filter(({ sector }) => group.sectors.includes(sector))
                .length,
              expected,
            ),
          };
        }),
      };
    }),
    countyNotStated: postings.filter(({ county }) => county === null).length,
  };
}
