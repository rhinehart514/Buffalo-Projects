import {
  employerCoverage,
  employerIdentityKey,
  filingIdentityKey,
  type EmployerCoverageBand,
} from "./employerCoverage";
import { marketCoverage, type LaborBenchmarks } from "./marketCoverage";

import type { Sector } from "@/jobs/schema";
import type { EmployerFilings } from "@/organizations/employerFilings";

/**
 * How much of Western New York hiring Buffalo Projects reads, stated two
 * ways, each against a public denominator:
 *
 * - Employers: the WNY employers in the Department of Labor's Form 5500
 *   filings (single-employer plans with 50+ active participants, filed from a
 *   WNY town), and how many of them a registered Job Source reads. Size bands
 *   rank by plan participants; the counts are plan-wide and are never used as
 *   local headcount or as weights.
 * - Openings: open WNY postings against the openings BLS data implies the
 *   eight counties have (QCEW jobs times the national JOLTS openings rate, as
 *   in `marketCoverage`). It is a measure of reach, not a share of hires.
 *
 * Computed from the published snapshot, so every refresh (which deploys)
 * restates it.
 */

/** One open WNY posting, as much of it as coverage needs. */
export interface CoveragePosting {
  employer: string | null;
  sourceOrganization: string | null;
  sector: Sector;
}

export interface RegionalCoverageSource {
  name: string;
  url: string;
  period: string;
}

export interface RegionalCoverage {
  asOf: string;
  employers: {
    planYear: number;
    minimumParticipants: number;
    /** Filed WNY employers (M). */
    filed: number;
    /** Of those, read by a registered Job Source (N). */
    read: number;
    /** Read filed employers with at least one open WNY posting now. */
    readWithOpenPostings: number;
    bands: EmployerCoverageBand[];
  };
  postings: {
    /** Open WNY postings in the snapshot (remote roles excluded). */
    wny: number;
    /** Of those, postings at a filed employer. */
    atFiledEmployers: number;
  };
  market: {
    employmentPeriod: string;
    openingsPeriod: string;
    /** Openings QCEW x JOLTS implies for the eight counties. */
    expectedOpenings: number;
    /** Open WNY postings per expected opening. */
    postingsPerExpectedOpening: number | null;
  };
  summary: string;
  method: string[];
  limits: string[];
  sources: RegionalCoverageSource[];
}

const QCEW_URL = "https://www.bls.gov/cew/";
const JOLTS_URL = "https://fred.stlouisfed.org/series/JTSJOR";

/** "Delaware North / Patina Group (Buffalo)" names two employers. */
function nameParts(label: string | null): string[] {
  if (!label) {
    return [];
  }
  const plain = label.replace(/\s*\([^)]*\)/gu, "").trim();
  return [plain, ...plain.split(/\s+\/\s+/u)]
    .map((part) => part.trim())
    .filter(Boolean);
}

function number(value: number): string {
  return value.toLocaleString("en-US");
}

export function regionalCoverage({
  asOf,
  postings,
  filings,
  readNames,
  benchmarks,
}: {
  asOf: string;
  postings: readonly CoveragePosting[];
  filings: EmployerFilings;
  readNames: readonly string[];
  benchmarks: LaborBenchmarks;
}): RegionalCoverage {
  const employers = employerCoverage(filings, readNames);
  const unread = new Set(employers.unread.map(filingIdentityKey));
  const filed = new Set(filings.filings.map(filingIdentityKey));
  const readKeys = new Set([...filed].filter((key) => !unread.has(key)));

  /**
   * A posting belongs to a filed employer when its own employer name, or
   * failing that its source's organization, resolves to that filing.
   */
  const filedKeyOf = (posting: CoveragePosting): string | null => {
    for (const label of [posting.employer, posting.sourceOrganization]) {
      for (const part of nameParts(label)) {
        const key = employerIdentityKey(part);
        if (filed.has(key)) {
          return key;
        }
      }
      if (nameParts(label).length > 0) {
        return null;
      }
    }
    return null;
  };

  let atFiledEmployers = 0;
  const withPostings = new Set<string>();
  const bySector: Partial<Record<Sector, number>> = {};
  for (const posting of postings) {
    bySector[posting.sector] = (bySector[posting.sector] ?? 0) + 1;
    const key = filedKeyOf(posting);
    if (key) {
      atFiledEmployers += 1;
      if (readKeys.has(key)) {
        withPostings.add(key);
      }
    }
  }

  const market = marketCoverage(benchmarks, bySector).total;
  const filedCount = employers.total.employers;
  const readCount = employers.total.read;
  const reach =
    market.coverage === null ? null : Math.round(market.coverage * 1000) / 1000;

  return {
    asOf,
    employers: {
      planYear: filings.planYear,
      minimumParticipants: filings.minimumParticipants,
      filed: filedCount,
      read: readCount,
      readWithOpenPostings: withPostings.size,
      bands: employers.bands,
    },
    postings: { wny: postings.length, atFiledEmployers },
    market: {
      employmentPeriod: benchmarks.employment.period,
      openingsPeriod: benchmarks.openings.period,
      expectedOpenings: market.expectedOpenings,
      postingsPerExpectedOpening: reach,
    },
    summary:
      `We read ${number(readCount)} of the ${number(filedCount)} Western New York employers that filed a ${filings.planYear} Form 5500 for a plan with ${filings.minimumParticipants}+ active participants. ` +
      `${number(withPostings.size)} of them have open WNY postings today. ${number(atFiledEmployers)} of our ${number(postings.length)} open WNY postings are at a filed employer. ` +
      (reach === null
        ? ""
        : `Open WNY postings equal ${Math.round(reach * 100)}% of the ${number(market.expectedOpenings)} openings BLS data implies for the eight counties, a measure of reach, not a share of hires.`),
    method: [
      `Filed employers: single-employer benefit plans in the U.S. Department of Labor's ${filings.planYear} Form 5500 and 5500-SF filings whose sponsor address is in a WNY town, with at least ${filings.minimumParticipants} active participants, one row per employer.`,
      "Read: a registered Job Source that we collect automatically names the employer, after legal suffixes (Inc., LLC) are dropped and reviewed aliases are applied.",
      "Postings at filed employers: open WNY postings whose employer name, or else whose source's organization, matches a filed employer the same way.",
      `Expected openings: BLS QCEW jobs in Erie, Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee and Orleans counties (${benchmarks.employment.period}) times the national JOLTS openings rate (${benchmarks.openings.period}), as openings = jobs x rate / (1 - rate).`,
      "Recomputed from the published snapshot on every daily refresh.",
    ],
    limits: [
      "Plan participant counts are plan-wide, so a national employer filing from Buffalo reports its whole workforce. They only sort employers into size bands; they are not local headcount.",
      "Employers that file from outside WNY are missing from the filed set however many people they employ here, and public employers (governments, school districts, SUNY) do not file Form 5500.",
      "Employers read only through a board that carries many employers count as unread.",
      "A posting is not an opening: one posting can fill several seats and some openings are never posted. JOLTS has no county rate, so the national rate stands in.",
    ],
    sources: [
      {
        name: "U.S. Department of Labor, EBSA Form 5500 datasets",
        url: filings.source,
        period: `Plan year ${filings.planYear}`,
      },
      {
        name: benchmarks.employment.source,
        url: QCEW_URL,
        period: benchmarks.employment.period,
      },
      {
        name: benchmarks.openings.source,
        url: JOLTS_URL,
        period: benchmarks.openings.period,
      },
    ],
  };
}
