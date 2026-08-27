import type { NormalizedJobPosting } from "./types";

import snapshotJson from "@/data/jobs-snapshot.json";
import type {
  SourceLedgerRun,
  SourceLedgerRunStatus,
} from "@/publicData/sourceLedger";

export const JOBS_SNAPSHOT_SCHEMA_VERSION = 1 as const;

export type JobEvidenceBasis =
  | "source-reported"
  | "checked-at-source"
  | "retained-after-failure";

export type PublishedJob = NormalizedJobPosting & {
  checkedAt: string;
  evidenceBasis: JobEvidenceBasis;
};

export type JobSourceRunStatus = SourceLedgerRunStatus;
export type JobSourceRun = SourceLedgerRun;

export interface JobsSnapshotCoverage {
  activePostingCount: number;
  sourceReportedPostingCount: number;
  checkedPostingCount: number;
  retainedPostingCount: number;
  sourceCount: number;
  healthySourceCount: number;
  retainedSourceCount: number;
  failedSourceCount: number;
}

export interface PublishedJobsSnapshot {
  schemaVersion: typeof JOBS_SNAPSHOT_SCHEMA_VERSION;
  generatedAt: string;
  jobs: PublishedJob[];
  coverage: JobsSnapshotCoverage;
  sourceRuns: JobSourceRun[];
}

/** Generated and validated by scripts/refresh-jobs.ts before publication. */
export const PUBLISHED_JOBS_SNAPSHOT =
  snapshotJson as unknown as PublishedJobsSnapshot;
