import { LaborBenchmarksSchema } from "./marketCoverage";
import { regionalCoverage, type RegionalCoverage } from "./regionalCoverage";

import employerFilings from "@/data/employer-filings.json";
import laborBenchmarks from "@/data/labor-benchmarks.json";
import { countsInWnyLaborMarket } from "@/jobs/jobScope";
import { currentJobsSnapshot } from "@/jobs/organizationRecord";
import { readPublicJobs } from "@/jobs/read";
import { readEmployerNames } from "@/jobs/sourceRegistry";
import { EmployerFilingsSchema } from "@/organizations/employerFilings";

const FILINGS = EmployerFilingsSchema.parse(employerFilings);
const BENCHMARKS = LaborBenchmarksSchema.parse(laborBenchmarks);

let cached: { generatedAt: string; coverage: RegionalCoverage } | null = null;

/**
 * Regional coverage for the deployed snapshot. The snapshot changes only with
 * a deploy, and every refresh deploys, so it is computed once per snapshot.
 */
export function publishedRegionalCoverage(
  now: Date = new Date(),
): RegionalCoverage {
  const snapshot = currentJobsSnapshot();
  if (cached?.generatedAt !== snapshot.generatedAt) {
    const postings = readPublicJobs(now, snapshot)
      .jobs.filter(countsInWnyLaborMarket)
      .map((job) => ({
        employer: job.employer,
        sourceOrganization: job.source.organization,
        sector: job.sector,
      }));
    cached = {
      generatedAt: snapshot.generatedAt,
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
