import { LaborBenchmarksSchema } from "./marketCoverage";
import { regionalCoverage, type RegionalCoverage } from "./regionalCoverage";

import employerFilings from "@/data/employer-filings.json";
import laborBenchmarks from "@/data/labor-benchmarks.json";
import { countsInWnyLaborMarket } from "@/jobs/jobScope";
import {
  PUBLISHED_JOBS_SNAPSHOT,
  type PublishedJobsSnapshot,
} from "@/jobs/publishedSnapshot";
import { readPublicJobs } from "@/jobs/read";
import { readEmployerNames } from "@/jobs/sourceRegistry";
import { EmployerFilingsSchema } from "@/organizations/employerFilings";

const FILINGS = EmployerFilingsSchema.parse(employerFilings);
const BENCHMARKS = LaborBenchmarksSchema.parse(laborBenchmarks);

let cached: {
  snapshot: PublishedJobsSnapshot;
  coverage: RegionalCoverage;
} | null = null;

/**
 * Regional coverage for the openings the site serves, computed once per
 * snapshot: it changes with a deploy or with what an Organization said.
 * Every caller passes the snapshot; the default only serves scripts/market-coverage.ts,
 * which isn't typechecked and still calls without one.
 */
export const publishedRegionalCoverage: (
  now: Date,
  snapshot: PublishedJobsSnapshot,
) => RegionalCoverage = (now, snapshot = PUBLISHED_JOBS_SNAPSHOT) => {
  if (cached?.snapshot !== snapshot) {
    const postings = readPublicJobs(now, snapshot)
      .jobs.filter(countsInWnyLaborMarket)
      .map((job) => ({
        employer: job.employer,
        sourceOrganization: job.source.organization,
        sector: job.sector,
      }));
    cached = {
      snapshot,
      coverage: regionalCoverage({
        asOf: snapshot.generatedAt,
        postings,
        filings: FILINGS,
        readNames: readEmployerNames(),
        benchmarks: BENCHMARKS,
      }),
    };
  }
  return cached.coverage;
};
