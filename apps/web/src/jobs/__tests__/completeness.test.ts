import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  completenessBySource,
  completenessDrift,
  describeCompletenessDrift,
  statedFields,
} from "../completeness";
import { publishedJob } from "../facts";
import { normalizeJobPosting } from "../normalize";
import type { PublishedJob, WorkMode } from "../schema";

const NOW = "2026-10-26T12:00:00.000Z";

interface FixtureFacts {
  pay?: boolean;
  workMode?: WorkMode;
  employmentType?: PublishedJob["employmentType"];
  postedAt?: string | null;
}

function job(sourceId: string, index: number, facts: FixtureFacts = {}) {
  const base = publishedJob(
    normalizeJobPosting({
      id: `${sourceId}-${index}`,
      title: "Analyst",
      employer: "Fixture employer",
      location: { city: "Buffalo", region: "NY", country: "US" },
      sector: "technology",
      workMode: facts.workMode ?? "unknown",
      opportunityKind: "job",
      employmentType: facts.employmentType ?? "unknown",
      freshness: "current",
      postedAt: facts.postedAt ?? null,
      applicationUrl: `https://example.invalid/jobs/${sourceId}/${index}`,
      sourceTier: "canonical-employer",
      source: {
        sourceId,
        organization: `${sourceId} org`,
        sourceUrl: "https://example.invalid/jobs",
        sourceTier: "canonical-employer",
        sector: "technology",
        verifiedAt: NOW,
      },
    }),
    NOW,
    "checked-at-source",
  );
  return facts.pay
    ? {
        ...base,
        facts: {
          ...base.facts,
          pay: {
            value: {
              min: 20,
              max: 25,
              period: "hour" as const,
              currency: "USD",
            },
            quote: "$20-$25/hour",
            origin: "source-field" as const,
          },
        },
      }
    : base;
}

function jobs(
  sourceId: string,
  count: number,
  stated: (index: number) => FixtureFacts,
): PublishedJob[] {
  return Array.from({ length: count }, (_, index) =>
    job(sourceId, index, stated(index)),
  );
}

describe("statedFields", () => {
  it("counts only facts the posting states", () => {
    expect(statedFields(job("a", 0))).toMatchObject({
      pay: false,
      workMode: false,
      employmentType: false,
      postedDate: false,
      shift: false,
      license: false,
      benefits: false,
      signOnBonus: false,
    });
    expect(
      statedFields(
        job("a", 1, {
          pay: true,
          workMode: "hybrid",
          employmentType: "full_time",
          postedAt: "2026-10-20",
        }),
      ),
    ).toMatchObject({
      pay: true,
      workMode: true,
      employmentType: true,
      postedDate: true,
    });
  });
});

describe("completenessBySource", () => {
  it("groups by source, largest first", () => {
    const rows = completenessBySource([
      ...jobs("small", 1, () => ({ pay: true })),
      ...jobs("large", 3, (index) => ({ pay: index === 0 })),
    ]);
    expect(
      rows.map((row) => [row.sourceId, row.postings, row.stated.pay]),
    ).toEqual([
      ["large", 3, 1],
      ["small", 1, 1],
    ]);
  });
});

describe("completenessDrift", () => {
  const before = jobs("ats", 20, () => ({
    pay: true,
    workMode: "onsite",
    employmentType: "full_time",
  }));

  it("flags a field whose stated share fell more than 20 points", () => {
    // Pay falls from 100% to 50%; work mode from 100% to 80% (exactly 20 points).
    const after = jobs("ats", 20, (index) => ({
      pay: index < 10,
      workMode: index < 16 ? "onsite" : "unknown",
      employmentType: "full_time",
    }));
    const drifts = completenessDrift(before, after);
    expect(drifts).toEqual([
      {
        sourceId: "ats",
        organization: "ats org",
        field: "pay",
        previousShare: 1,
        currentShare: 0.5,
        previousPostings: 20,
        currentPostings: 20,
      },
    ]);
    expect(describeCompletenessDrift(drifts[0]!)).toBe(
      "ats org (ats): pay stated on 50% of 20 postings, down from 100% of 20",
    );
  });

  it("ignores small sources, new sources, and improvements", () => {
    const smallBefore = jobs("small", 9, () => ({ pay: true }));
    const smallAfter = jobs("small", 9, () => ({}));
    const fresh = jobs("new", 30, () => ({}));
    const better = jobs("ats", 20, () => ({
      pay: true,
      workMode: "remote",
      employmentType: "full_time",
      postedAt: "2026-10-20",
    }));
    expect(
      completenessDrift(
        [...before, ...smallBefore],
        [...better, ...smallAfter, ...fresh],
      ),
    ).toEqual([]);
  });

  it("needs the minimum on both sides", () => {
    const shrunk = jobs("ats", 9, () => ({}));
    expect(completenessDrift(before, shrunk)).toEqual([]);
  });
});
