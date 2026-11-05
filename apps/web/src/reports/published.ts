import { jobsEditionPath } from "./jobsEditionPaths";

import { JOBS_EDITION_INDEX } from "@/data/reports/jobsEditionIndex";
import { TECH_PULSE_REPORT_INDEX } from "@/data/reports/techPulseReportIndex";

/**
 * Every published report, newest first. Kept free of report data so the
 * footer can link the newest one without shipping editions to the browser:
 * monthly jobs editions come from the generated index, which carries only
 * these fields. published.test.ts checks it against the frozen editions.
 */
export interface PublishedReport {
  readonly path: string;
  readonly title: string;
  readonly publishedOn: string;
  readonly summary: string;
  /** The frozen edition's open data. */
  readonly csvPath: string;
}

const JOBS_REPORTS: readonly PublishedReport[] = JOBS_EDITION_INDEX.map(
  (edition) => ({
    path: jobsEditionPath(edition.edition),
    title: `Buffalo and WNY jobs snapshot, ${edition.monthLabel}`,
    publishedOn: edition.publishedOn,
    summary: `${edition.openings.toLocaleString("en-US")} current openings across Buffalo and Western New York employers in ${edition.monthLabel}: employer concentration, sectors, listing age, and published pay.`,
    csvPath: `/reports/${edition.slug}.csv`,
  }),
);

export const PUBLISHED_REPORTS: readonly PublishedReport[] = [
  ...JOBS_REPORTS,
  ...TECH_PULSE_REPORT_INDEX,
].sort((left, right) => right.publishedOn.localeCompare(left.publishedOn));

export const LATEST_REPORT = PUBLISHED_REPORTS[0]!;
