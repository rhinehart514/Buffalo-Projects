/**
 * Every published report, newest first. Kept free of report data so the
 * footer can link the newest one without shipping editions to the browser;
 * published.test.ts checks it against the frozen editions.
 */
export interface PublishedReport {
  readonly path: string;
  readonly title: string;
  readonly publishedOn: string;
  readonly summary: string;
  /** The frozen edition's open data. */
  readonly csvPath: string;
}

export const PUBLISHED_REPORTS: readonly PublishedReport[] = [
  {
    path: "/reports/buffalo-jobs-september-2026",
    title: "Buffalo and WNY jobs snapshot, September 2026",
    publishedOn: "2026-10-26",
    summary:
      "Current openings across Buffalo and Western New York employers at the end of September: employer concentration, sectors, listing age, and published pay.",
    csvPath: "/reports/buffalo-jobs-september-2026.csv",
  },
  {
    path: "/reports/tech-hiring-pulse/2026-09",
    title: "WNY Tech Hiring Pulse, September 2026 baseline",
    publishedOn: "2026-10-11",
    summary:
      "Tech job postings across Buffalo and Western New York employers, with occupations, seniority, pay disclosure, and work arrangement.",
    csvPath: "/reports/tech-hiring-pulse-2026-09.csv",
  },
  {
    path: "/reports/buffalo-jobs-august-2026",
    title: "Buffalo and WNY jobs snapshot, August 2026",
    publishedOn: "2026-08-14",
    summary:
      "Current openings across Buffalo and Western New York employers: employer concentration, sectors, listing age, and published pay.",
    csvPath: "/reports/buffalo-jobs-august-2026.csv",
  },
];

export const LATEST_REPORT = PUBLISHED_REPORTS[0]!;
