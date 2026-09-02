import type { RuntimeCollectorConfig } from "./collectorConfigs";
import {
  collectGreenhouseJobsResult,
  collectJsonLdJobsResult,
  collectLeverJobsResult,
  collectWorkdayJobsResult,
  type CollectorFetchOptions,
  type CollectorResult,
} from "./collectors";

const DEFAULT_ACQUISITION_OPTIONS: CollectorFetchOptions = {
  timeoutMs: 45_000,
  maxResponseBytes: 8_000_000,
};

/** The module-owned dispatcher used by the refresh worker for approved sources. */
export async function collectConfiguredSource(
  config: RuntimeCollectorConfig,
  options: CollectorFetchOptions = DEFAULT_ACQUISITION_OPTIONS,
): Promise<CollectorResult> {
  switch (config.adapter) {
    case "workday-cxs":
      return await collectWorkdayJobsResult(config, options);
    case "greenhouse-board-api":
      return await collectGreenhouseJobsResult(config, options);
    case "lever-postings-api":
      return await collectLeverJobsResult(config, options);
    case "jsonld":
      return await collectJsonLdJobsResult(config, options);
  }
}
