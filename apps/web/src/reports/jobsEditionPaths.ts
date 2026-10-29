/**
 * Addresses of the monthly jobs report. `/reports/buffalo-jobs` always shows
 * the newest edition, so links and rank collect on one URL; each month keeps
 * its own fixed page under it. Free of edition data so the edge middleware and
 * the site footer can import it.
 */

export const JOBS_EDITIONS_PATH = "/reports/buffalo-jobs";

const EDITION_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/u;

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
] as const;

export function isJobsEditionMonth(value: string): boolean {
  return EDITION_PATTERN.test(value);
}

/** `/reports/buffalo-jobs/2026-09` for the September 2026 edition. */
export function jobsEditionPath(edition: string): string {
  return `${JOBS_EDITIONS_PATH}/${edition}`;
}

/**
 * The first editions lived at `/reports/buffalo-jobs-september-2026`. Returns
 * the month page such a path moved to, or null for anything else (including
 * the CSVs, which keep their names).
 */
export function legacyJobsEditionPath(pathname: string): string | null {
  const match = /^\/reports\/buffalo-jobs-([a-z]+)-(\d{4})\/?$/u.exec(pathname);
  if (!match) {
    return null;
  }
  const month = MONTHS.indexOf(match[1] as (typeof MONTHS)[number]);
  if (month < 0) {
    return null;
  }
  return jobsEditionPath(`${match[2]}-${String(month + 1).padStart(2, "0")}`);
}

/** `2026-09` -> `September 2026`. */
export function jobsEditionMonthLabel(edition: string): string {
  const month = MONTHS[Number(edition.slice(5, 7)) - 1]!;
  return `${month[0]!.toUpperCase()}${month.slice(1)} ${edition.slice(0, 4)}`;
}

/** `2026-09` -> `buffalo-jobs-september-2026`, the CSV's file name. */
export function jobsEditionSlug(edition: string): string {
  return `buffalo-jobs-${MONTHS[Number(edition.slice(5, 7)) - 1]}-${edition.slice(0, 4)}`;
}
