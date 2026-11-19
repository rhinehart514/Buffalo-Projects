import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { collectConfiguredSource } from "../acquisition";
import { JOB_COLLECTOR_CONFIGS } from "../collectorConfigs";
import type { RuntimeCollectorConfig } from "../collectorTypes";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";

const offline: CollectorFetcher = async () => {
  throw new Error("offline");
};

const lever: RuntimeCollectorConfig = {
  adapter: "lever-postings-api",
  canonicalSourceId: "lever-fixture",
  pagination: { type: "none", parameters: [] },
  sourceId: "lever-fixture",
  organization: "Lever Fixture",
  companySlug: "fixture",
};

/**
 * Adapters whose every source is paused for robots.txt: PeopleAdmin (UB,
 * Buffalo State) and UKG (ECMC, People Inc.).
 */
const peopleAdmin: RuntimeCollectorConfig = {
  adapter: "peopleadmin-atom",
  canonicalSourceId: "peopleadmin-fixture",
  pagination: { type: "none", parameters: [] },
  sourceId: "peopleadmin-fixture",
  organization: "PeopleAdmin Fixture",
  siteUrl: "https://jobs.example.edu",
};

const ukg: RuntimeCollectorConfig = {
  adapter: "ukg-pro-recruiting",
  canonicalSourceId: "ukg-fixture",
  pagination: { type: "none", parameters: [] },
  sourceId: "ukg-fixture",
  organization: "UKG Fixture",
  boardUrl: "https://recruiting.ultipro.com/FIX1000FIXT/JobBoard/fixture",
};

const workable: RuntimeCollectorConfig = {
  adapter: "workable-xml-stream",
  canonicalSourceId: "workable-fixture",
  sourceId: "workable-fixture",
  organization: "Workable global job board",
  pagination: { type: "single-stream", parameters: [] },
};

const haley: RuntimeCollectorConfig = {
  adapter: "haley-rss",
  canonicalSourceId: "haley-fixture",
  organization: "Haley Fixture Agency",
  feedUrl: "https://jobs.example.com/rss/rss.smpl?ff=1",
  pagination: { type: "single-response", parameters: [] },
};

/** One approved config per adapter, plus fixtures for adapters with none. */
const ONE_PER_ADAPTER = [
  ...new Map(
    [...JOB_COLLECTOR_CONFIGS, lever, peopleAdmin, ukg, workable, haley].map(
      (config) => [config.adapter, config],
    ),
  ).values(),
];

describe("collectConfiguredSource", () => {
  it("covers every adapter the runtime config can name", () => {
    expect(ONE_PER_ADAPTER.map((config) => config.adapter).sort()).toEqual([
      "adp-workforce-now",
      "civicplus-jobs",
      "crelate-rss",
      "eightfold-career-site",
      "erie-county-job-postings",
      "findly-search-api",
      "greenhouse-board-api",
      "haley-rss",
      "icims-career-site",
      "icims-portal",
      "infor-landmark-jobs",
      "isolved-hire-sitemap",
      "jsonld",
      "jsonld-sitemap",
      "lever-postings-api",
      "mycivilservice-portal",
      "nfta-job-notices",
      "paradox-career-site",
      "paylocity-board",
      "peopleadmin-atom",
      "phenom-career-site",
      "pinpoint-postings-json",
      "recruitfront-board",
      "schoolspring-board",
      "statejobsny-vacancy-table",
      "successfactors-rss",
      "talentbrew-location-pages",
      "target-job-search",
      "ukg-pro-recruiting",
      "wordpress-rest",
      "workable-xml-stream",
      "workday-cxs",
    ]);
  });

  it.each(ONE_PER_ADAPTER.map((config) => [config.adapter, config] as const))(
    "routes %s to its collector and records rate-limit waits",
    async (_adapter, config) => {
      const result = await collectConfiguredSource(config, {
        fetcher: offline,
        timeoutMs: 1_000,
      });

      expect(result.failures.length).toBeGreaterThan(0);
      expect(result.jobs).toEqual([]);
      expect(result.evidence).toMatchObject({
        rateLimitWaits: 0,
        rateLimitWaitMs: 0,
      });
    },
  );
});
