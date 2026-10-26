import { JobsAccuracyHistorySchema } from "./jobsAccuracy";
import { JobsEditionSchema } from "./jobsEdition";
import { TechPulseEditionSchema } from "./techPulse";

import august2026 from "@/data/reports/jobs-2026-08.json";
import september2026 from "@/data/reports/jobs-2026-09.json";
import jobsAccuracyHistory from "@/data/reports/jobs-accuracy-history.json";
import techPulse202609 from "@/data/reports/tech-pulse-2026-09.json";

/** Frozen by scripts/freeze-jobs-report.ts; a bad artifact fails the build here. */
export const AUGUST_2026_JOBS_EDITION = JobsEditionSchema.parse(august2026);
export const SEPTEMBER_2026_JOBS_EDITION =
  JobsEditionSchema.parse(september2026);

/** Frozen by scripts/freeze-tech-pulse.ts, newest first. */
export const TECH_PULSE_EDITIONS = [techPulse202609]
  .map((edition) => TechPulseEditionSchema.parse(edition))
  .sort((left, right) => right.edition.localeCompare(left.edition));

/** Rebuilt by scripts/jobs-accuracy-audit.ts from the weekly reports, newest first. */
export const JOBS_ACCURACY_HISTORY =
  JobsAccuracyHistorySchema.parse(jobsAccuracyHistory);
