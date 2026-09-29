import { describe, expect, it, vi } from "vitest";

import {
  interpretedJobFilters,
  listJobSourcesMcpOutputSchema,
  searchJobsForMcp,
  searchJobsMcpInputSchema,
  searchJobsMcpOutputSchema,
} from "../jobsMcpService";
import {
  getPublishedJobById,
  listPublishedJobSources,
} from "../jobSearchService";

import { FIRST_SEEN_LEDGER } from "@/changes/firstSeenLedger";
import { buildLocalSearchIntent } from "@/map/publicSearch";
import type { PublicSearchJev } from "@/map/publicSearchJev";
import { fakeJevAnswers } from "@/test/fakeJevAnswers";

const noKey: PublicSearchJev = { run: null, spendBudget: async () => true };

describe("jobs MCP output contract", () => {
  it("matches every live search result and source list", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ limit: 50 }),
      noKey,
    );
    expect(result.jobs.length).toBeGreaterThan(0);
    expect(result.interpreted).toBeNull();
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
    expect(
      listJobSourcesMcpOutputSchema.safeParse(listPublishedJobSources())
        .success,
    ).toBe(true);
  });

  it("dates each job by when Buffalo Projects first published it", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ limit: 50 }),
      noKey,
    );
    const [newest] = result.jobs;
    expect(newest?.id).toBeTruthy();
    expect(newest?.firstSeenAt).toBe(
      FIRST_SEEN_LEDGER.jobs[newest?.id ?? ""]?.firstSeenAt,
    );
    const firstSeen = result.jobs.map((job) => job.firstSeenAt);
    expect(firstSeen).toEqual([...firstSeen].sort().reverse());
    expect(getPublishedJobById(newest?.id ?? "")?.firstSeenAt).toBe(
      newest?.firstSeenAt,
    );

    // A scout that passes the snapshot its last search read sees nothing
    // until a refresh adds openings.
    const again = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({ newSince: result.coverage.checkedAt }),
      noKey,
    );
    expect(again.pagination.totalMatching).toBe(0);
  });
});

describe("plain-language search_jobs", () => {
  it("runs Jev's interpretation into typed filters and reports them", async () => {
    const run = fakeJevAnswers((request) =>
      "goal" in request.questions
        ? { sector_healthcare: 0.95, layer_job: 0.97 }
        : {},
    );
    const spendBudget = vi.fn(async () => true);

    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({
        query: "hospital jobs with no degree",
        limit: 50,
      }),
      { run, spendBudget },
    );

    expect(result.interpreted).toMatchObject({
      mode: "jev",
      filters: {
        words: "hospital",
        sector: "healthcare",
        noDegreeRequired: true,
      },
    });
    expect(spendBudget).toHaveBeenCalledTimes(1);
    expect(result.jobs.length).toBeGreaterThan(0);
    expect(searchJobsMcpOutputSchema.safeParse(result).success).toBe(true);
    for (const job of result.jobs) {
      expect(job.sector).toBe("healthcare");
      expect(job.attributes.degree?.value).not.toBe("required");
      expect(job.attributes.degree).not.toBeNull();
    }
  });

  it("interprets locally without a key, and explicit filters win", async () => {
    const result = await searchJobsForMcp(
      searchJobsMcpInputSchema.parse({
        query: "remote jobs near amherst",
        workMode: "onsite",
        limit: 50,
      }),
      noKey,
    );

    expect(result.interpreted).toMatchObject({
      mode: "local",
      filters: {
        workMode: "remote",
        location: "amherst",
      },
    });
    expect(result.jobs.length).toBeGreaterThan(0);
    for (const job of result.jobs) {
      expect(job.workMode).toBe("onsite");
      expect(job.location.display?.toLowerCase()).toContain("amherst");
    }
  });

  it("keeps only words the person typed, never the parser's expansions", () => {
    const query = "design jobs";
    const intent = buildLocalSearchIntent(query);

    expect(intent.roleTerms).toEqual(expect.arrayContaining(["designer"]));
    expect(interpretedJobFilters(query, intent)).toEqual({ words: "design" });
  });

  it("reads a pay floor as annual pay", () => {
    const query = "jobs that pay at least 60k near amherst";

    expect(interpretedJobFilters(query, buildLocalSearchIntent(query))).toEqual(
      { location: "amherst", minAnnualPay: 60_000 },
    );
  });

  it("leaves entry-level, a preference, to an explicit seniority", () => {
    const query = "entry level software jobs";

    expect(interpretedJobFilters(query, buildLocalSearchIntent(query))).toEqual(
      { words: "software", sector: "technology" },
    );
  });
});
