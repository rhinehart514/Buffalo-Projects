import type { RuntimeCollectorConfig } from "./collectorConfigs";
import {
  collectCrelateJobsResult,
  collectFindlyJobsResult,
  collectGreenhouseJobsResult,
  collectHaleyJobsResult,
  collectIcimsCareerSiteJobsResult,
  collectIcimsPortalJobsResult,
  collectInforLandmarkJobsResult,
  collectJsonLdJobsResult,
  collectLeverJobsResult,
  collectPaylocityJobsResult,
  collectPeopleAdminAtomJobsResult,
  collectPinpointJobsResult,
  collectWorkableJobsResult,
  collectRecruitFrontJobsResult,
  collectStateJobsNyJobsResult,
  collectSuccessFactorsRssJobsResult,
  collectUkgRecruitingJobsResult,
  collectWordPressRestJobsResult,
  collectWorkdayJobsResult,
  type CollectorFetchOptions,
  type CollectorResult,
} from "./collectors";
import { isWnyLocationText } from "./geography";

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

async function collectWithAdapter(
  config: RuntimeCollectorConfig,
  options: CollectorFetchOptions,
): Promise<CollectorResult> {
  switch (config.adapter) {
    case "haley-rss":
      return await collectHaleyJobsResult(config, options);
    case "pinpoint-postings-json":
      return await collectPinpointJobsResult(
        {
          ...config,
          listingInScope: (location) =>
            Boolean(
              location &&
              /,\s*(?:NY|New York)\b/i.test(location) &&
              isWnyLocationText(location),
            ),
        },
        options,
      );
    case "workable-xml-stream":
      return await collectWorkableJobsResult(config, options);
    case "crelate-rss":
      return await collectCrelateJobsResult(config, options);
    case "workday-cxs":
      return await collectWorkdayJobsResult(config, options);
    case "greenhouse-board-api":
      return await collectGreenhouseJobsResult(config, options);
    case "lever-postings-api":
      return await collectLeverJobsResult(config, options);
    case "successfactors-rss":
      return await collectSuccessFactorsRssJobsResult(config, options);
    case "peopleadmin-atom":
      return await collectPeopleAdminAtomJobsResult(config, options);
    case "wordpress-rest":
      return await collectWordPressRestJobsResult(config, options);
    case "ukg-pro-recruiting":
      return await collectUkgRecruitingJobsResult(config, options);
    case "icims-portal":
      return await collectIcimsPortalJobsResult(config, options);
    case "icims-career-site":
      return await collectIcimsCareerSiteJobsResult(config, options);
    case "infor-landmark-jobs":
      return await collectInforLandmarkJobsResult(config, options);
    case "findly-search-api":
      return await collectFindlyJobsResult(config, options);
    case "statejobsny-vacancy-table":
      return await collectStateJobsNyJobsResult(config, options);
    case "recruitfront-board":
      return await collectRecruitFrontJobsResult(config, options);
    case "paylocity-board":
      return await collectPaylocityJobsResult(config, options);
    case "jsonld":
      return await collectJsonLdJobsResult(config, options);
  }
}
