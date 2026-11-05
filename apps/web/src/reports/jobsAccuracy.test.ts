import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { JOBS_ACCURACY_HISTORY } from "./accuracyHistory";
import {
  accuracyHistory,
  accuracySummaryMarkdown,
  buildAccuracyReport,
  JobsAccuracyReportSchema,
  latestPublishedWeek,
  sourceIssueBodies,
  type AccuracyReportInput,
} from "./jobsAccuracy";

import type { JobAuditResult } from "@/jobs/accuracy/schema";

function exact(id: string, sourceId = "acme"): JobAuditResult {
  return {
    jobId: id,
    sourceId,
    employer: "Acme",
    title: "Machinist",
    url: `https://acme.example/${id}`,
    verdict: "exact",
    checked: ["open", "title"],
  };
}

function wrong(
  id: string,
  type: "posted-date" | "closed" | "pay-missing",
  sourceId = "acme",
): JobAuditResult {
  return {
    jobId: id,
    sourceId,
    employer: "Acme",
    title: "Machinist",
    url: `https://acme.example/${id}`,
    verdict: "error",
    checked: ["open", "posted-date"],
    errors: [{ type, shown: "2026-10-07", source: "2026-09-02" }],
  };
}

function unread(id: string): JobAuditResult {
  return {
    jobId: id,
    sourceId: "spa",
    employer: "Startup",
    title: "Engineer",
    url: `https://spa.example/${id}`,
    verdict: "unverifiable",
    reason: "js-only",
    detail: "The page serves 0 characters of text.",
  };
}

function input(
  results: JobAuditResult[],
  previous: AccuracyReportInput["previous"] = null,
): AccuracyReportInput {
  return {
    week: "2026-W43",
    checkedOn: "2026-10-19",
    method: "automated",
    methodNote: "test",
    snapshotGeneratedAt: "2026-10-19T11:00:00.000Z",
    seed: "2026-W43",
    rule: "test rule",
    population: 1700,
    results,
    previous,
  };
}

const range = (count: number, make: (index: number) => JobAuditResult) =>
  Array.from({ length: count }, (_, index) => make(index));

describe("buildAccuracyReport", () => {
  it("rates errors over the verified jobs and keeps every sample id", () => {
    const report = buildAccuracyReport(
      input([
        ...range(6, (index) => exact(`e${index}`)),
        wrong("w1", "posted-date"),
        wrong("w2", "closed", "other"),
        unread("u1"),
      ]),
    );
    expect(report.status).toBe("published");
    expect(report.counts).toEqual({
      sampled: 9,
      verified: 8,
      unverifiable: 1,
      exact: 6,
      withError: 2,
    });
    expect(report.errorRate).toBe(0.25);
    expect(report.errorTypes.find((total) => total.type === "closed")).toEqual({
      type: "closed",
      count: 1,
      rate: 0.125,
    });
    expect(report.sampleIds).toHaveLength(9);
    expect(report.examples.map((example) => example.jobId)).toEqual([
      "w2",
      "w1",
    ]);
    expect(JobsAccuracyReportSchema.parse(report)).toEqual(report);
  });

  it("publishes no rate when more than a quarter of the sample is unreadable", () => {
    const atLimit = buildAccuracyReport(
      input([...range(3, (index) => exact(`e${index}`)), unread("u1")]),
    );
    expect(atLimit.status).toBe("published");

    const over = buildAccuracyReport(
      input([
        ...range(5, (index) => exact(`e${index}`)),
        wrong("w1", "closed"),
        ...range(3, (index) => unread(`u${index}`)),
      ]),
    );
    expect(over.status).toBe("unverifiable");
    expect(over.errorRate).toBeNull();
    expect(over.errorTypes.every((total) => total.rate === null)).toBe(true);
    expect(over.sources.every((source) => source.errorRate === null)).toBe(
      true,
    );
    expect(over.alerts).toEqual([]);
    expect(accuracySummaryMarkdown(over)).toContain("Unverifiable week");
  });

  it("flags sources over 15% errors and error types new since last week", () => {
    const previous = buildAccuracyReport({
      ...input(range(10, (index) => exact(`p${index}`))),
      week: "2026-W42",
    });
    const report = buildAccuracyReport(
      input(
        [
          ...range(7, (index) => exact(`e${index}`)),
          wrong("w1", "pay-missing", "flaky"),
          exact("f2", "flaky"),
        ],
        previous,
      ),
    );
    expect(report.alerts).toEqual([
      {
        kind: "source-error-rate",
        sourceId: "flaky",
        withError: 1,
        verified: 2,
        errorRate: 0.5,
      },
      {
        kind: "new-error-type",
        type: "pay-missing",
        count: 1,
        previousWeek: "2026-W42",
      },
    ]);
    const [issue] = sourceIssueBodies(report);
    expect(issue?.title).toBe("Jobs accuracy 2026-W43: flaky at 50% errors");
    expect(issue?.body).toContain("| Machinist | pay-missing |");
    // An alert whose errors no longer stand gets no issue.
    expect(
      sourceIssueBodies({
        ...report,
        results: report.results.map((result) =>
          result.jobId === "w1" ? exact("w1", "flaky") : result,
        ),
      }),
    ).toEqual([]);
  });

  it("rejects counts that do not add up", () => {
    const report = buildAccuracyReport(input([exact("e1")]));
    expect(() =>
      JobsAccuracyReportSchema.parse({
        ...report,
        counts: { ...report.counts, exact: 0 },
      }),
    ).toThrow();
  });
});

describe("accuracyHistory", () => {
  it("carries each automated week's per-source results", () => {
    const report = buildAccuracyReport(
      input([exact("e1"), wrong("w1", "posted-date"), unread("u1")]),
    );
    const [week] = accuracyHistory([report]).weeks;
    expect(week?.sources).toEqual(
      report.sources.map(
        ({ sourceId, sampled, verified, withError, errorRate }) => ({
          sourceId,
          sampled,
          verified,
          withError,
          errorRate,
        }),
      ),
    );
    expect(week?.sources.length).toBeGreaterThan(0);
  });
});

describe("committed accuracy reports", () => {
  const directory = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "data",
    "reports",
  );
  const reports = readdirSync(directory)
    .filter((name) => /^jobs-accuracy-\d{4}-W\d{2}\.json$/u.test(name))
    .map((name) =>
      JobsAccuracyReportSchema.parse(
        JSON.parse(readFileSync(join(directory, name), "utf8")),
      ),
    );

  it("parse, and the history the page reads is rebuilt from them", () => {
    expect(reports.length).toBeGreaterThan(0);
    expect(JOBS_ACCURACY_HISTORY).toEqual(accuracyHistory(reports));
  });

  it("start from the 2026-10-16 manual baseline", () => {
    const baseline = reports.find((report) => report.week === "2026-W42");
    expect(baseline).toMatchObject({
      method: "manual-agent baseline",
      checkedOn: "2026-10-16",
      counts: { sampled: 45, exact: 29, withError: 16 },
    });
    expect(baseline?.sampleIds).toHaveLength(45);
    // The baseline recorded totals only: its sources carry sample sizes, no results.
    const week = JOBS_ACCURACY_HISTORY.weeks.find(
      (entry) => entry.week === "2026-W42",
    );
    expect(week?.sources.reduce((sum, source) => sum + source.sampled, 0)).toBe(
      45,
    );
    expect(
      week?.sources.every(
        (source) => source.verified === null && source.errorRate === null,
      ),
    ).toBe(true);
    expect(week?.sources).toContainEqual({
      sourceId: "43north-jobs-43north-org-jobs",
      sampled: 7,
      verified: null,
      withError: null,
      errorRate: null,
    });
    expect(latestPublishedWeek(JOBS_ACCURACY_HISTORY)).not.toBeNull();
  });
});
