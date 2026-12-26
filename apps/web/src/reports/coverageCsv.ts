import type { CoverageByPlace } from "./coverageByPlace";

import { toCsv } from "@/lib/csv";

export const COVERAGE_CSV_PATH = "/data/jobs/coverage.csv";

const HEADINGS = [
  "county",
  "industry",
  "open_jobs_listed",
  "openings_expected",
  "listed_per_expected",
] as const;

/** One row a county, then one for each industry in it. */
export function coverageCsv({ counties }: CoverageByPlace): string {
  return toCsv(
    HEADINGS,
    counties.flatMap(({ county, industries, ...total }) =>
      [{ label: "All industries", ...total }, ...industries].map((row) => [
        county,
        row.label,
        row.postings,
        row.expectedOpenings ?? "",
        row.coverage ?? "",
      ]),
    ),
  );
}
