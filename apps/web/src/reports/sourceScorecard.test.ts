import { describe, expect, it } from "vitest";

import { JOBS_ACCURACY_HISTORY } from "./accuracyHistory";
import type { JobsAccuracyHistory, JobsAccuracyWeek } from "./jobsAccuracy";
import {
  buildSourceScorecard,
  SourceScorecardSchema,
  sourceAudit,
} from "./sourceScorecard";

import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import type { PublishedJob } from "@/jobs/schema";

const NOW = "2026-10-26T12:00:00.000Z";

function job(sourceId: string, index: number, posted: boolean): PublishedJob {
  return publishedJob(
    normalizeJobPosting({
      id: `${sourceId}-${index}`,
      title: "Analyst",
      employer: "Fixture employer",
      location: { city: "Buffalo", region: "NY", country: "US" },
      sector: "technology",
      workMode: index === 0 ? "remote" : "unknown",
      opportunityKind: "job",
      employmentType: "full_time",
      freshness: "current",
      postedAt: posted ? "2026-10-20" : null,
      applicationUrl: `https://example.invalid/jobs/${sourceId}/${index}`,
      sourceTier: "canonical-employer",
      source: {
        sourceId,
        organization: `${sourceId} posting org`,
        sourceUrl: "https://example.invalid/jobs",
        sourceTier: "canonical-employer",
        sector: "technology",
        verifiedAt: NOW,
      },
    }),
    NOW,
    "checked-at-source",
  );
}

function week(
  name: string,
  sources: JobsAccuracyWeek["sources"],
  method: JobsAccuracyWeek["method"] = "automated",
): JobsAccuracyWeek {
  return {
    week: name,
    checkedOn: "2026-10-23",
    method,
    status: "published",
    counts: {
      sampled: 4,
      verified: 4,
      unverifiable: 0,
      exact: 3,
      withError: 1,
    },
    errorRate: 0.25,
    errorTypes: [],
    sources,
  };
}

const HISTORY: JobsAccuracyHistory = {
  schemaVersion: 1,
  weeks: [
    week("2026-W43", [
      {
        sourceId: "audited",
        sampled: 2,
        verified: 2,
        withError: 1,
        errorRate: 0.5,
      },
    ]),
    week(
      "2026-W42",
      [
        {
          sourceId: "audited",
          sampled: 1,
          verified: null,
          withError: null,
          errorRate: null,
        },
        {
          sourceId: "baseline",
          sampled: 2,
          verified: null,
          withError: null,
          errorRate: null,
        },
      ],
      "manual-agent baseline",
    ),
  ],
};

describe("sourceAudit", () => {
  it("uses the newest week that sampled the source", () => {
    expect(sourceAudit("audited", HISTORY)).toEqual({
      status: "audited",
      week: "2026-W43",
      checkedOn: "2026-10-23",
      sampled: 2,
      verified: 2,
      withError: 1,
      errorRate: 0.5,
    });
  });

  it("says when a week recorded totals only, or the source was never sampled", () => {
    expect(sourceAudit("baseline", HISTORY)).toEqual({
      status: "sampled-totals-only",
      week: "2026-W42",
      checkedOn: "2026-10-23",
      sampled: 2,
    });
    expect(sourceAudit("added-after", HISTORY)).toEqual({
      status: "not-yet-audited",
    });
  });
});

describe("buildSourceScorecard", () => {
  const snapshot = {
    generatedAt: NOW,
    jobs: [
      job("audited", 0, true),
      job("audited", 1, false),
      job("added-after", 0, true),
      job("added-after", 1, true),
      job("added-after", 2, true),
    ],
    sourceRuns: [],
  };

  it("scores each source and the whole snapshot", () => {
    const scorecard = buildSourceScorecard(snapshot, HISTORY);
    expect(SourceScorecardSchema.parse(scorecard)).toEqual(scorecard);
    expect(scorecard.sources.map((source) => source.sourceId)).toEqual([
      "added-after",
      "audited",
    ]);
    expect(scorecard.sources[1]).toMatchObject({
      organization: "audited posting org",
      postings: 2,
      stated: { pay: 0, workMode: 0.5, employmentType: 1, postedDate: 0.5 },
      audit: { status: "audited", errorRate: 0.5 },
    });
    expect(scorecard.sources[0]!.audit).toEqual({ status: "not-yet-audited" });
    expect(scorecard.corpus).toEqual({
      postings: 5,
      stated: {
        pay: 0,
        workMode: 0.4,
        employmentType: 1,
        postedDate: 0.8,
        shift: 0,
        hoursPerWeek: 0,
        license: 0,
        entryLevel: 0,
        benefits: 0,
        signOnBonus: 0,
      },
      sources: 2,
      sourcesNotYetAudited: 1,
      postingsFromSourcesNotYetAudited: 0.6,
      latestAudit: {
        week: "2026-W43",
        checkedOn: "2026-10-23",
        errorRate: 0.25,
      },
      scorecard: "https://buffaloprojects.com/api/jobs/sources",
    });
  });

  it("prefers the source run's organization name", () => {
    const scorecard = buildSourceScorecard(
      {
        ...snapshot,
        sourceRuns: PUBLISHED_JOBS_SNAPSHOT.sourceRuns
          .slice(0, 1)
          .map((run) => ({ ...run, sourceId: "audited" })),
      },
      HISTORY,
    );
    expect(
      scorecard.sources.find((source) => source.sourceId === "audited")
        ?.organization,
    ).toBe(PUBLISHED_JOBS_SNAPSHOT.sourceRuns[0]?.organization);
  });

  it("covers every source in the published snapshot", () => {
    const scorecard = buildSourceScorecard(
      PUBLISHED_JOBS_SNAPSHOT,
      JOBS_ACCURACY_HISTORY,
    );
    expect(scorecard.corpus.postings).toBe(PUBLISHED_JOBS_SNAPSHOT.jobs.length);
    expect(new Set(scorecard.sources.map((source) => source.sourceId))).toEqual(
      new Set(PUBLISHED_JOBS_SNAPSHOT.jobs.map((posting) => posting.sourceId)),
    );
  });
});
