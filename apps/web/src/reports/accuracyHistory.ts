import { JobsAccuracyHistorySchema } from "./jobsAccuracy";

import jobsAccuracyHistory from "@/data/reports/jobs-accuracy-history.json";

/** Rebuilt by scripts/jobs-accuracy-audit.ts from the weekly reports, newest first. */
export const JOBS_ACCURACY_HISTORY =
  JobsAccuracyHistorySchema.parse(jobsAccuracyHistory);
