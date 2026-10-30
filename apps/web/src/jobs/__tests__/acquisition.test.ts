import { describe, expect, it } from "vitest";

import { collectConfiguredSource } from "../acquisition";
import {
  JOB_COLLECTOR_CONFIGS,
  type RuntimeCollectorConfig,
} from "../collectorConfigs";
import type { CollectorFetcher } from "../collectors/types";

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

/** One approved config per adapter, plus fixtures for adapters with none. */
const ONE_PER_ADAPTER = [
  ...new Map(
    [...JOB_COLLECTOR_CONFIGS, lever, peopleAdmin, ukg].map((config) => [
      config.adapter,
      config,
    ]),
  ).values(),
];

describe("collectConfiguredSource", () => {
  it("covers every adapter the runtime config can name", () => {
    expect(ONE_PER_ADAPTER.map((config) => config.adapter).sort()).toEqual([
      "findly-search-api",
      "greenhouse-board-api",
      "icims-career-site",
      "icims-portal",
      "infor-landmark-jobs",
      "jsonld",
      "lever-postings-api",
      "paylocity-board",
      "peopleadmin-atom",
      "recruitfront-board",
      "statejobsny-vacancy-table",
      "successfactors-rss",
      "ukg-pro-recruiting",
      "wordpress-rest",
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
