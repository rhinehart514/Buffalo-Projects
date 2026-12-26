import {
  coverageByPlace,
  type CoverageByPlace,
  type PlacedPosting,
} from "./coverageByPlace";
import { FrameReportSchema } from "./employerFrame";
import { industryEmployment } from "./industryEmploymentLive";
import { LaborBenchmarksSchema } from "./marketCoverage";
import { regionalCoverage, type RegionalCoverage } from "./regionalCoverage";

import employerFilings from "@/data/employer-filings.json";
import employerFrame from "@/data/employer-frame.json";
import laborBenchmarks from "@/data/labor-benchmarks.json";
import { countsInWnyLaborMarket } from "@/jobs/jobScope";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
import { readPublicJobs } from "@/jobs/read";
import { readEmployerNames } from "@/jobs/sourceRegistry";
import { EmployerFilingsSchema } from "@/organizations/employerFilings";
import { findWnyMunicipality, WNY_COUNTIES } from "@/places/wnyMunicipalities";
import { countyOfZip } from "@/places/wnyZips";

const FILINGS = EmployerFilingsSchema.parse(employerFilings);
const BENCHMARKS = LaborBenchmarksSchema.parse(laborBenchmarks);

let cached: {
  snapshot: PublishedJobsSnapshot;
  coverage: RegionalCoverage;
  places: CoverageByPlace;
} | null = null;

/** Every employer the open lists hold, counted; see `employerFrame.ts`. */
export const EMPLOYER_FRAME = FrameReportSchema.parse(employerFrame);

function countyNamed({
  city,
  postalCode,
}: {
  city: string | null;
  postalCode: string | null;
}): PlacedPosting["county"] {
  const county = WNY_COUNTIES.find((name) => city === `${name} County`);
  return (
    county ??
    (city ? findWnyMunicipality(city)?.county : null) ??
    (postalCode ? countyOfZip(postalCode) : null) ??
    null
  );
}

/**
 * Regional coverage for the openings the site serves, computed once per
 * snapshot: it changes with a deploy or with what an Organization said.
 */
export function publishedRegionalCoverage(
  now: Date,
  snapshot: PublishedJobsSnapshot,
): RegionalCoverage {
  return publishedCoverage(now, snapshot).coverage;
}

/** Postings against expected openings for each industry in each county. */
export function publishedCoverageByPlace(
  now: Date,
  snapshot: PublishedJobsSnapshot,
): CoverageByPlace {
  return publishedCoverage(now, snapshot).places;
}

function publishedCoverage(
  now: Date,
  snapshot: PublishedJobsSnapshot,
): NonNullable<typeof cached> {
  if (cached?.snapshot === snapshot) {
    return cached;
  }
  const jobs = readPublicJobs(now, snapshot).jobs.filter(
    countsInWnyLaborMarket,
  );
  const places = coverageByPlace(
    industryEmployment(),
    BENCHMARKS,
    jobs.map(({ location, sector }) => ({
      county: countyNamed(location),
      sector,
    })),
  );
  cached = {
    snapshot,
    places,
    coverage: regionalCoverage({
      asOf: snapshot.generatedAt,
      postings: jobs.map((job) => ({
        employer: job.employer,
        sourceOrganization: job.source.organization,
        sector: job.sector,
      })),
      filings: FILINGS,
      readNames: readEmployerNames(),
      benchmarks: BENCHMARKS,
      places,
    }),
  };
  return cached;
}
