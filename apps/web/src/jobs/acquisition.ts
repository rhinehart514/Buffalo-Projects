import {
  collectWithAdapter,
  JOB_COLLECTORS,
  type RuntimeCollectorConfig,
} from "./collectorAdapters";
import type { CollectorOptions } from "./collectors/adapter";
import type { CollectorResult } from "./collectors/types";
import { jobSourcePolicy } from "./sourceRegistry";

import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

const DEFAULT_ACQUISITION_OPTIONS: CollectorFetchOptions = {
  timeoutMs: 45_000,
  maxResponseBytes: 8_000_000,
};

/** Skip detail reads for listings that are plainly outside WNY. */
function scopedConfig(config: RuntimeCollectorConfig): RuntimeCollectorConfig {
  const { listingScope } = JOB_COLLECTORS[config.adapter];
  const localInventory = jobSourcePolicy(
    config.sourceId ?? config.canonicalSourceId,
  )?.localInventory;
  return listingScope && !localInventory
    ? { ...config, listingInScope: listingScope }
    : config;
}

/**
 * The module-owned dispatcher used by the refresh worker for approved sources.
 * Records the source's HTTP 429 back-offs in its evidence.
 */
export async function collectConfiguredSource(
  config: RuntimeCollectorConfig,
  options: CollectorOptions = {},
): Promise<CollectorResult> {
  const rateLimit = { waits: 0, waitMs: 0 };
  const result = await collectWithAdapter(scopedConfig(config), {
    ...DEFAULT_ACQUISITION_OPTIONS,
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
