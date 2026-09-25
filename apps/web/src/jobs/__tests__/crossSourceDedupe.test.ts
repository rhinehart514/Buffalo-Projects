import type { Questions, SystemOneRequest } from "@typesafe-ai/sdk";
import { describe, expect, it, vi } from "vitest";

import { dedupeCrossSourceJobs, jobCandidatePairs } from "../crossSourceDedupe";
import { publishedJob } from "../facts";
import { normalizeJobPosting } from "../normalize";
import { FORTY_THREE_NORTH_SOURCE_ID } from "../refresh";
import type { PublishedJob } from "../schema";

import type { JevRunner } from "@/services/jev";

function job(
  id: string,
  sourceId: string,
  title: string,
  employer: string,
): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      id,
      sourceId,
      externalId: id,
      title,
      employer,
      applicationUrl: `https://example.com/${sourceId}/${id}`,
      freshness: "current",
    }),
    "2026-09-25T12:00:00.000Z",
    sourceId === FORTY_THREE_NORTH_SOURCE_ID
      ? "source-reported"
      : "checked-at-source",
  );
}

const board = (id: string, title: string, employer: string) =>
  job(`43n-${id}`, FORTY_THREE_NORTH_SOURCE_ID, title, employer);
const employer = (id: string, title: string, name: string) =>
  job(`ats-${id}`, "rich-products-careers-rich-com", title, name);

/** Answers "same" with the probability keyed by the board listing's title. */
function fakeJev(byTitle: Record<string, number>) {
  return vi.fn(async (request: SystemOneRequest<Questions>) => {
    const state = request.state as { B: { title: string } };
    return {
      model: "jev-test",
      usage: { input_tokens: 300, output_tokens: 20 },
      answers: { same: { type: "noul", noul: byTitle[state.B.title] ?? 0 } },
    };
  }) as unknown as JevRunner & ReturnType<typeof vi.fn>;
}

describe("cross-source job dedupe", () => {
  it("pairs a 43North listing only with the same employer's own record", () => {
    const pairs = jobCandidatePairs([
      board("1", "Graphic Designer", "Rich Products Corporation"),
      employer("1", "Graphic Designer", "Rich Products"),
      // Same title, different employer: never proposed.
      board("2", "Graphic Designer", "Confirmo"),
      // Two employer-sourced records are never paired with each other.
      job("x", "other-ats", "Graphic Designer", "Rich Products"),
    ]);
    expect(
      pairs.map((pair) =>
        [pair.left.externalId, pair.right.externalId].sort().join(" + "),
      ),
    ).toEqual(["43n-1 + ats-1", "43n-1 + x"]);
  });

  it("keeps the employer record, drops the board copy, and reports unsure pairs", async () => {
    const jobs = [
      board("1", "Graphic Designer", "Rich Products"),
      employer("1", "Graphic Designer", "Rich Products"),
      board("2", "Senior Accounting Analyst", "Rich Products"),
      employer("2", "Accounting Analyst", "Rich Products"),
      board("3", "Logistics Analyst", "Rich Products"),
      employer("3", "Logistics Analyst II", "Rich Products"),
    ];
    const run = fakeJev({
      "Graphic Designer": 0.97,
      "Senior Accounting Analyst": 0.05,
      "Logistics Analyst": 0.6,
    });
    const { jobs: kept, report } = await dedupeCrossSourceJobs(jobs, { run });

    const keptIds = kept.map((j) => j.externalId);
    expect(keptIds).not.toContain("43n-1");
    expect(keptIds).toContain("ats-1");
    expect(kept).toHaveLength(5);
    expect(report.merged).toEqual([
      expect.objectContaining({
        kept: expect.objectContaining({
          id: "rich-products-careers-rich-com:ats-1",
        }),
        dropped: expect.objectContaining({
          id: `${FORTY_THREE_NORTH_SOURCE_ID}:43n-1`,
        }),
        probability: 0.97,
      }),
    ]);
    expect(report.unsure).toEqual([
      expect.objectContaining({
        dropped: expect.objectContaining({
          id: `${FORTY_THREE_NORTH_SOURCE_ID}:43n-3`,
        }),
      }),
    ]);
    expect(report.judgedDifferent).toBeGreaterThanOrEqual(1);
    expect(report.stats.calls).toBe(report.candidatePairs);
  });

  it("merges nothing without a key or a cached verdict", async () => {
    const jobs = [
      board("1", "Graphic Designer", "Rich Products"),
      employer("1", "Graphic Designer", "Rich Products"),
    ];
    const { jobs: kept, report } = await dedupeCrossSourceJobs(jobs, {
      run: null,
    });
    expect(kept).toHaveLength(2);
    expect(report).toMatchObject({ candidatePairs: 1, pending: 1, merged: [] });
  });

  it("keeps both records when the judge call fails", async () => {
    const run = vi.fn(async () => {
      throw new Error("timeout");
    }) as unknown as JevRunner;
    const { jobs: kept, report } = await dedupeCrossSourceJobs(
      [
        board("1", "Graphic Designer", "Rich Products"),
        employer("1", "Graphic Designer", "Rich Products"),
      ],
      { run },
    );
    expect(kept).toHaveLength(2);
    expect(report.failed).toBe(1);
  });
});
