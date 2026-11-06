import type { JOB_COLLECTORS } from "./collectorAdapters";

export type JobAdapter = keyof typeof JOB_COLLECTORS;
export type CollectorConfigByAdapter = {
  [A in JobAdapter]: Parameters<(typeof JOB_COLLECTORS)[A]>[0];
};
export type RuntimeCollectorConfig<A extends JobAdapter = JobAdapter> = {
  [K in A]: CollectorConfigByAdapter[K] & {
    adapter: K;
    canonicalSourceId: string;
  };
}[A];
