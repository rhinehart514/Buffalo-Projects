import type { RawJobPosting } from "../jobs/types";

import seed from "./buffalo-jobs.json";

export type BuffaloJobSeed = RawJobPosting & {
  activeAtSource: true;
  checkedAt: string;
};

export const BUFFALO_JOBS = seed.jobs as unknown as readonly BuffaloJobSeed[];
