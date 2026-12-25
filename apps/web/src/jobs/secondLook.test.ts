import { describe, expect, it, vi } from "vitest";

import type { SourceObservation } from "./accuracy/sourceRead";
import { publishedJob } from "./facts";
import { normalizeJobPosting } from "./normalize";
import {
  applyCollectedPartition,
  type CollectedSourcePartition,
} from "./refresh";
import type { PublishedJob } from "./schema";
import { secondLook, type ReadPosting } from "./secondLook";

const NOW = new Date("2026-12-25T12:00:00.000Z");

function job(id: number): PublishedJob {
  const normalized = normalizeJobPosting({
    source: {
      sourceId: "s",
      organization: "Employer",
      sourceUrl: "https://example.com/careers",
      sourceTier: "canonical-employer",
      sector: "manufacturing",
      geography: "Buffalo, NY",
      platform: "ATS",
      verifiedAt: "2026-12-25",
    },
    sourceId: "s",
    externalId: `${id}`,
    title: `Technician ${id}`,
    employer: "Employer",
    url: `https://example.com/jobs/${id}`,
    applicationUrl: `https://example.com/jobs/${id}`,
    location: "Buffalo, NY",
    opportunityKind: "job",
    sector: "manufacturing",
    sourceTier: "canonical-employer",
    freshness: "current",
  });
  return publishedJob(normalized, NOW.toISOString(), "checked-at-source");
}

const previous = Array.from({ length: 30 }, (_, index) => job(index));

function partition(jobs: PublishedJob[]): CollectedSourcePartition {
  return {
    sourceId: "s",
    organization: "Employer",
    collector: "workday-cxs",
    attemptedAt: NOW.toISOString(),
    status: "complete",
    jobs,
    observed: jobs.length,
    reason: null,
    authoritative: true,
  };
}

const gone: SourceObservation = {
  kind: "closed",
  evidence: "http-404",
  detail: "The source answered HTTP 404.",
  applyLinkBroken: false,
};

function look(
  next: PublishedJob[],
  readPosting: ReadPosting,
  reread: PublishedJob[] = next,
) {
  return secondLook(previous, partition(next), {
    now: NOW,
    readPosting,
    reread: () => Promise.resolve(partition(reread)),
  });
}

describe("a second look at a suspicious drop", () => {
  const kept = previous.slice(0, 15);

  it("clears the hold when the missing postings say they are gone", async () => {
    const result = await look(kept, () => Promise.resolve(gone));
    expect(result?.look).toMatchObject({
      cleared: true,
      missing: 15,
      gone: 15,
    });
    const applied = applyCollectedPartition(previous, result!.partition, NOW);
    expect(applied.requiresReview).toBe(false);
    expect(applied.jobs).toHaveLength(15);
  });

  it.each([
    [
      "the pages cannot be read",
      {
        kind: "unverifiable",
        reason: "unreachable",
        detail: "timeout",
      },
    ],
    [
      "every address redirects",
      {
        kind: "closed",
        evidence: "redirected-to-listing",
        detail: "moved",
        applyLinkBroken: false,
      },
    ],
  ] satisfies [string, SourceObservation][])(
    "keeps holding, and keeps every job, when %s",
    async (_, seen) => {
      const result = await look(kept, () => Promise.resolve(seen));
      expect(result?.look.cleared).toBe(false);
      const applied = applyCollectedPartition(previous, result!.partition, NOW);
      expect(applied.requiresReview).toBe(true);
      expect(applied.jobs).toHaveLength(30);
    },
  );

  it("keeps holding when a read throws", async () => {
    const result = await look(kept, () => Promise.reject(new Error("boom")));
    expect(result?.look).toMatchObject({ cleared: false, unreadable: 15 });
  });

  it("does not clear on a second read that lists a posting called gone", async () => {
    const result = await look(kept, () => Promise.resolve(gone), previous);
    expect(result?.look.cleared).toBe(false);
  });

  it("asks nothing when the refresh would not hold the source", async () => {
    const readPosting = vi.fn();
    expect(await look(previous.slice(0, 29), readPosting)).toBeNull();
    expect(readPosting).not.toHaveBeenCalled();
  });
});
