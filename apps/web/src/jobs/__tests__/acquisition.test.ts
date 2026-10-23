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

/** One approved config per adapter, plus Lever, which has none approved yet. */
const ONE_PER_ADAPTER = [
  ...new Map(
    [...JOB_COLLECTOR_CONFIGS, lever].map((config) => [config.adapter, config]),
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
