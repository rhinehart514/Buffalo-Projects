import type { RuntimeCollectorConfig } from "./collectorConfigs";
import {
  collectFindlyJobsResult,
  collectGreenhouseJobsResult,
  collectIcimsCareerSiteJobsResult,
  collectIcimsPortalJobsResult,
  collectInforLandmarkJobsResult,
  collectJsonLdJobsResult,
  collectLeverJobsResult,
  collectPaylocityJobsResult,
  collectPeopleAdminAtomJobsResult,
  collectRecruitFrontJobsResult,
  collectStateJobsNyJobsResult,
  collectSuccessFactorsRssJobsResult,
  collectUkgRecruitingJobsResult,
  collectWordPressRestJobsResult,
  collectWorkdayJobsResult,
  type CollectorFetchOptions,
  type CollectorResult,
} from "./collectors";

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
  options: CollectorFetchOptions = DEFAULT_ACQUISITION_OPTIONS,
): Promise<CollectorResult> {
  const rateLimit = { waits: 0, waitMs: 0 };
  const result = await collectWithAdapter(config, { ...options, rateLimit });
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
