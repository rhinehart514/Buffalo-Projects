import { JobsEditionSchema, type JobsEdition } from "./jobsEdition";

import { JOBS_EDITION_FILES } from "@/data/reports/jobsEditionFiles";

/**
 * Frozen by apps/web/scripts/freeze-jobs-report.ts or the daily refresh's
 * apps/web/scripts/monthly-jobs-edition.ts; newest first. A bad artifact
 * fails the build here.
 */
export const JOBS_EDITIONS: readonly JobsEdition[] = JOBS_EDITION_FILES.map(
  (edition) => JobsEditionSchema.parse(edition),
).sort((left, right) => right.edition.localeCompare(left.edition));

export const LATEST_JOBS_EDITION = JOBS_EDITIONS[0]!;

export function findJobsEdition(edition: string): JobsEdition | null {
  return JOBS_EDITIONS.find((entry) => entry.edition === edition) ?? null;
}

/**
 * The edition before this one when the two read different numbers of
 * sources, so the page can say their figures are not a trend. Null when there
 * is no earlier edition or both read the same number of sources.
 */
export function incomparablePreviousEdition(
  edition: JobsEdition,
): JobsEdition | null {
  const previous = JOBS_EDITIONS.find(
    (entry) => entry.edition < edition.edition,
  );
  return previous && previous.sourceCount !== edition.sourceCount
    ? previous
    : null;
}
