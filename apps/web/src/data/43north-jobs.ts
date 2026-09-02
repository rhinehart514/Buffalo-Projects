import snapshot from "./43north-jobs.json";

import type { NormalizedJobPosting } from "@/jobs/types";

export type FortyThreeNorthJob = NormalizedJobPosting & {
  checkedAt: string;
  sourceReportedActive: true;
};

export const FORTY_THREE_NORTH_JOBS =
  snapshot.jobs as unknown as readonly FortyThreeNorthJob[];
