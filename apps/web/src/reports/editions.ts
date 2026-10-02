import { JobsEditionSchema } from "./jobsEdition";

import august2026 from "@/data/reports/jobs-2026-08.json";

/** Frozen by scripts/freeze-jobs-report.ts; a bad artifact fails the build here. */
export const AUGUST_2026_JOBS_EDITION = JobsEditionSchema.parse(august2026);
