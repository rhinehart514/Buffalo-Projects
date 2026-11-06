import { JobsAccuracyHistorySchema } from "./jobsAccuracy";

import jobsAccuracyHistory from "@/data/reports/jobs-accuracy-history.json";

/** Rebuilt by apps/web/scripts/jobs-accuracy-audit.ts from weekly reports, newest first. */
export const JOBS_ACCURACY_HISTORY =
  JobsAccuracyHistorySchema.parse(jobsAccuracyHistory);
