// @vitest-environment jsdom
import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import { normalizeJobPosting } from "../../normalize";
import {
  collectPaylocityJobsResult,
  paylocityBoardJobs,
  paylocityPageData,
} from "../paylocity";
import type { CollectorFetcher } from "@/lib/http/collectionTypes";

import {
  paylocityBoardHtml,
  paylocityBoardPageData,
  paylocityPostingHtml,
} from "./paylocityFixtures";

function textResponse(body: string, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: {
      get: (name: string) =>
        name.toLowerCase() === "content-length"
          ? String(new TextEncoder().encode(body).byteLength)
          : null,
    },
    text: async () => body,
  };
}

const BOARD_URL =
  "https://recruiting.paylocity.com/recruiting/jobs/All/39024931-7f4c-4385-888c-69353e7de833/Buffalo-Pumps";

const config = {
  sourceId: "buffalo-pumps-fixture",
  organization: "Buffalo Pumps (ITT)",
  sector: "manufacturing" as const,
  sourceTier: "canonical-employer" as const,
  boardUrl: BOARD_URL,
};

describe("Paylocity board pageData", () => {
  it("reads the embedded object even when strings hold braces", () => {
    expect(paylocityPageData(paylocityBoardHtml)).toEqual(
      paylocityBoardPageData,
    );
  });

  it("keeps public openings and drops internal-only ones", () => {
    expect(
      paylocityBoardJobs(paylocityBoardHtml).map((job) => job.JobId),
    ).toEqual([4590510, 2052077, 3000001, 4464102]);
  });

  it("fails loudly when the page carries no pageData", () => {
    expect(() => paylocityPageData("<html><body></body></html>")).toThrow(
      /no window\.pageData/u,
    );
  });
});

describe("Paylocity collector", () => {
  it("reads WNY postings' pages, skips other states, and drops removed postings", async () => {
    const calls: string[] = [];
    const fetcher: CollectorFetcher = async (url) => {
      calls.push(url);
      if (url === BOARD_URL) {
        return textResponse(paylocityBoardHtml);
      }
      if (url.endsWith("/Recruiting/Jobs/Details/4590510")) {
        return textResponse(paylocityPostingHtml);
      }
      if (url.endsWith("/Recruiting/Jobs/Details/4464102")) {
        return textResponse("<html><body>No structured data</body></html>");
      }
      return textResponse("not found", 404);
    };

    const result = await collectPaylocityJobsResult(config, { fetcher });

    // The Ohio posting's page is never read.
    expect(calls.filter((url) => !url.endsWith("/robots.txt"))).toEqual([
      BOARD_URL,
      "https://recruiting.paylocity.com/Recruiting/Jobs/Details/4590510",
      "https://recruiting.paylocity.com/Recruiting/Jobs/Details/2052077",
      "https://recruiting.paylocity.com/Recruiting/Jobs/Details/4464102",
    ]);
    // The posting placed nowhere is out of scope, not a failed read.
    expect(result.status).toBe("complete");
    expect(result.evidence).toMatchObject({
      sourceTotal: 4,
      outOfScopeCount: 2,
    });
    expect(result.goneDetails.map((failure) => failure.externalId)).toEqual([
      "2052077",
    ]);
    expect(result.jobs).toHaveLength(1);

    const [job] = result.jobs;
    expect(job).toMatchObject({
      externalId: "4590510",
      title: "Account Manager/Inside Sales",
      employer: "Buffalo Pumps (ITT)",
      url: "https://recruiting.paylocity.com/Recruiting/Jobs/Details/4590510",
      location: {
        address: "874 Oliver Street",
        city: "North Tonawanda",
        region: "NY",
        postalCode: "14120",
        country: "US",
      },
      pay: { min: 70000, max: 85000, currency: "USD", period: "year" },
      postedAt: "2026-10-15T19:18:46-05:00",
    });
    expect(job?.description).toContain("quotation development");

    const normalized = normalizeJobPosting({
      ...job,
      sourceId: config.sourceId,
    });
    expect(normalized.location.city).toBe("North Tonawanda");
    expect(normalized.employer).toBe("Buffalo Pumps (ITT)");
  });

  it("keeps a posting from the board when its page cannot be read", async () => {
    const fetcher: CollectorFetcher = async (url) => {
      if (url === BOARD_URL) {
        return textResponse(paylocityBoardHtml);
      }
      if (url.endsWith("/robots.txt")) {
        return textResponse("", 404);
      }
      return textResponse("unavailable", 503);
    };

    const result = await collectPaylocityJobsResult(config, {
      fetcher,
      retries: 0,
    });

    expect(result.status).toBe("partial");
    expect(result.jobs.map((job) => job.title)).toEqual([
      "Account Manager/Inside Sales",
      'CNC Machinist - 2nd or 3rd Shift {"quoted"}',
    ]);
    expect(result.jobs[0]).toMatchObject({
      location: { city: "North Tonawanda", region: "NY" },
      postedAt: "2026-10-15T14:18:31-05:00",
    });
    expect(result.jobs[0]?.description).toBeUndefined();
  });

  it("keeps a posting whose board row names a city but no state, as Paylocity leaves its page without JSON-LD", async () => {
    const board = {
      ...paylocityBoardPageData,
      Jobs: [
        {
          JobId: 4581320,
          JobTitle: "Searcher",
          PublishedDate: "2026-11-02T09:00:00-05:00",
          IsInternal: false,
          IsRemote: false,
          JobLocation: {
            Name: "WNY",
            Address: "403 Main St",
            Address2: null,
            City: "Buffalo",
            State: null,
            Zip: "14203",
            Country: "USA",
          },
        },
      ],
    };
    const fetcher: CollectorFetcher = async (url) => {
      if (url === BOARD_URL) {
        return textResponse(
          `<html><body><script>window.pageData = ${JSON.stringify(board)};</script></body></html>`,
        );
      }
      if (url.endsWith("/Recruiting/Jobs/Details/4581320")) {
        return textResponse("<html><body>Searcher. Apply</body></html>");
      }
      return textResponse("", 404);
    };

    const result = await collectPaylocityJobsResult(config, { fetcher });

    expect(result.status).toBe("complete");
    expect(result.detailFailures).toEqual([]);
    expect(result.jobs).toHaveLength(1);
    expect(result.jobs[0]).toMatchObject({
      externalId: "4581320",
      title: "Searcher",
      location: { address: "403 Main St", city: "Buffalo", region: null },
      postedAt: "2026-11-02T09:00:00-05:00",
    });
    expect(result.jobs[0]?.pay).toBeUndefined();
  });

  it("reports a listing failure when the board answers without pageData", async () => {
    const fetcher: CollectorFetcher = async (url) =>
      url === BOARD_URL
        ? textResponse("<html><body>Maintenance</body></html>")
        : textResponse("", 404);

    const result = await collectPaylocityJobsResult(config, { fetcher });

    expect(result.status).toBe("failed");
    expect(result.jobs).toEqual([]);
    expect(result.failures[0]).toMatchObject({
      kind: "listing",
      code: "invalid_response",
    });
  });
});
