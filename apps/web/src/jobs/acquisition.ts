import { JOB_COLLECTORS } from "./collectorAdapters";
import type { CollectorResult } from "./collectors/types";
import type {
  RuntimeCollectorConfig,
  JobAdapter,
  CollectorConfigByAdapter,
} from "./collectorTypes";

import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

const DEFAULT_ACQUISITION_OPTIONS: CollectorFetchOptions = {
  timeoutMs: 45_000,
  maxResponseBytes: 8_000_000,
};

/**
 * The module-owned dispatcher used by the refresh worker for approved sources.
 * Records the source's HTTP 429 back-offs in its evidence.
 */
export async function collectConfiguredSource(
  config: RuntimeCollectorConfig,
  options: CollectorFetchOptions = {},
): Promise<CollectorResult> {
  const rateLimit = { waits: 0, waitMs: 0 };
  const defaults =
    config.adapter === "workable-xml-stream"
      ? { timeoutMs: 120_000, maxResponseBytes: 1_500_000_000 }
      : DEFAULT_ACQUISITION_OPTIONS;
  const result = await collectWithAdapter(config, {
    ...defaults,
    ...options,
    rateLimit,
  });
  result.evidence = {
    ...result.evidence,
    rateLimitWaits: rateLimit.waits,
    rateLimitWaitMs: rateLimit.waitMs,
  };
  return result;
}

async function collectWithAdapter<A extends JobAdapter>(
  config: RuntimeCollectorConfig<A>,
  options: CollectorFetchOptions,
): Promise<CollectorResult> {
  const collectors: {
    [K in JobAdapter]: (
      config: CollectorConfigByAdapter[K],
      options: CollectorFetchOptions,
    ) => Promise<CollectorResult>;
  } = JOB_COLLECTORS;
  return collectors[config.adapter](config, options);
}
