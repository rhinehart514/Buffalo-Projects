import { JobsAccuracyHistorySchema } from "./jobsAccuracy";
import { JobsEditionSchema, type JobsEdition } from "./jobsEdition";
import { TechPulseEditionSchema } from "./techPulse";

import jobsAccuracyHistory from "@/data/reports/jobs-accuracy-history.json";
import { JOBS_EDITION_FILES } from "@/data/reports/jobsEditionFiles";
import techPulse202609 from "@/data/reports/tech-pulse-2026-09.json";

/**
 * Frozen by scripts/freeze-jobs-report.ts or, each month, by the daily
 * refresh (scripts/monthly-jobs-edition.ts); newest first. A bad artifact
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

/** Frozen by scripts/freeze-tech-pulse.ts, newest first. */
export const TECH_PULSE_EDITIONS = [techPulse202609]
  .map((edition) => TechPulseEditionSchema.parse(edition))
  .sort((left, right) => right.edition.localeCompare(left.edition));

/** Rebuilt by scripts/jobs-accuracy-audit.ts from the weekly reports, newest first. */
export const JOBS_ACCURACY_HISTORY =
  JobsAccuracyHistorySchema.parse(jobsAccuracyHistory);
