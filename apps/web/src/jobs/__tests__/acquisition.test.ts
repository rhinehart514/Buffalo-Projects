import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { collectConfiguredSource } from "../acquisition";
import { JOB_COLLECTOR_CONFIGS } from "../collectorConfigs";
import type { RuntimeCollectorConfig } from "../collectorAdapters";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";
import { HostThrottle } from "@/lib/http/hostThrottle";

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

const applicantStack: RuntimeCollectorConfig = {
  adapter: "applicantstack-board",
  canonicalSourceId: "applicantstack-fixture",
  pagination: { type: "none", parameters: [] },
  sourceId: "applicantstack-fixture",
  organization: "ApplicantStack Fixture",
  boardUrl: "https://fixture.applicantstack.com",
};

const prismHrHire: RuntimeCollectorConfig = {
  adapter: "prismhr-hire-rss",
  canonicalSourceId: "prismhr-hire-fixture",
  pagination: { type: "none", parameters: [] },
  sourceId: "prismhr-hire-fixture",
  organization: "PrismHR Hiring Fixture",
  boardUrl: "https://fixture.prismhr-hire.com",
};

/** One approved config per adapter, plus fixtures for adapters with none. */
const ONE_PER_ADAPTER = [
  ...new Map(
    [
      ...JOB_COLLECTOR_CONFIGS,
      applicantStack,
      lever,
      peopleAdmin,
      prismHrHire,
      ukg,
    ].map((config) => [config.adapter, config]),
  ).values(),
];

describe("collectConfiguredSource", () => {
  it("covers every adapter the runtime config can name", () => {
    expect(ONE_PER_ADAPTER.map((config) => config.adapter).sort()).toEqual([
      "adp-workforce-now",
      "applicantstack-board",
      "civicplus-jobs",
      "consider",
      "crelate-rss",
      "direct-employers",
      "eightfold-career-site",
      "erie-county-job-postings",
      "extra-space-careers",
      "findly-search-api",
      "greenhouse-board-api",
      "icims-career-site",
      "icims-portal",
      "infor-landmark-jobs",
      "isolved-hire-sitemap",
      "jsonld",
      "jsonld-list",
      "jsonld-sitemap",
      "lever-postings-api",
      "loxo-board",
      "mycivilservice-portal",
      "nfta-job-notices",
      "paradox-career-site",
      "paylocity-board",
      "peopleadmin-atom",
      "phenom-career-site",
      "pinpoint-postings-json",
      "prismhr-hire-rss",
      "recruitfront-board",
      "schoolspring-board",
      "statejobsny-vacancy-table",
      "successfactors-rss",
      "talentbrew-location-pages",
      "target-job-search",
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
        // Nothing is sent, so no host's gap is waited out.
        throttle: new HostThrottle(() => ({
          concurrency: 1,
          minIntervalMs: 0,
        })),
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
