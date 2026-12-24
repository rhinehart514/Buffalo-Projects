import { LaborBenchmarksSchema } from "./marketCoverage";
import { regionalCoverage, type RegionalCoverage } from "./regionalCoverage";

import employerFilings from "@/data/employer-filings.json";
import laborBenchmarks from "@/data/labor-benchmarks.json";
import { countsInWnyLaborMarket } from "@/jobs/jobScope";
import type { PublishedJobsSnapshot } from "@/jobs/publishedSnapshot";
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
 */
export function publishedRegionalCoverage(
  now: Date,
  snapshot: PublishedJobsSnapshot,
): RegionalCoverage {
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
}
