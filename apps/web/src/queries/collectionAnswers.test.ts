import "@/test/pinJobsSnapshotClock";

import { describe, expect, it } from "vitest";

import {
  collectionAnswers,
  collectionRolePay,
  collectionPayAnswer,
  collectionRecentPostings,
  collectionSummary,
  collectionEmployerLinks,
} from "./collectionAnswers";

import {
  getBuffaloNowProjection,
  type BuffaloNowJob,
} from "@/queries/buffaloNow";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import {
  listJobCollectionSlugs,
  getJobCollectionProjection,
} from "@/queries/jobCollections";

const readAt = new Date(
  Date.parse(PUBLISHED_JOBS_SNAPSHOT.generatedAt) + 3_600_000,
).toISOString();
const now = getBuffaloNowProjection(readAt.slice(0, 10), readAt);
const [slug] = listJobCollectionSlugs("location", now);

describe("collection answers", () => {
  it("answers a town's questions from its listings", () => {
    const projection = getJobCollectionProjection("location", slug!, now);
    expect(projection).toBeTruthy();
    const answers = collectionAnswers(projection!, "in Buffalo, NY");
    const { jobs, facts } = projection!.data;

    expect(answers[0]?.question).toBe("Who is hiring in Buffalo, NY?");
    expect(answers[0]?.answer).toContain(
      `${jobs.length.toLocaleString("en-US")} current opening`,
    );
    const partTime = answers.find((entry) =>
      entry.question.startsWith("Are there part-time"),
    );
    if (facts.partTime) {
      expect(partTime?.answer).toMatch(/^Yes\. /u);
    }
    expect(answers.at(-1)?.question).toBe("How do I apply?");
    for (const entry of answers) {
      expect(entry.answer).not.toMatch(/undefined|NaN/u);
    }
  });
});

describe("collection answers with roles", () => {
  it("names the most common roles only when asked", () => {
    const projection = getJobCollectionProjection("location", slug!, now)!;
    const question = (entry: { question: string }) =>
      entry.question.startsWith("What kinds of jobs");
    expect(collectionAnswers(projection, "in Buffalo, NY").some(question)).toBe(
      false,
    );
    const roles = collectionAnswers(projection, "in Buffalo, NY", {
      roles: true,
    }).find(question);
    if (projection.data.jobs.filter((job) => job.occupation).length >= 2) {
      expect(roles?.answer).toMatch(/^The most common roles are .+\(\d+\)/u);
    }
  });
});

const baseCollection = getJobCollectionProjection("location", slug!, now)!;
function posting(
  id: string,
  overrides: Partial<BuffaloNowJob> = {},
): BuffaloNowJob {
  return {
    ...baseCollection.data.jobs[0]!,
    id,
    detailPath: `/jobs/test-${id}`,
    occupation: {
      code: "29-1141.00",
      socCode: "29-1141",
      title: "Registered Nurses",
    },
    postedPay: { min: 20, max: 30, period: "hour", currency: "USD" },
    ...overrides,
  };
}
function collectionWith(jobs: readonly BuffaloNowJob[]) {
  return {
    ...baseCollection,
    data: { ...baseCollection.data, asOf: "2026-11-06", jobs },
  };
}

describe("source-backed collection pay", () => {
  it("requires five distinct postings for each role and unit, and reports posted endpoints", () => {
    const jobs = Array.from({ length: 5 }, (_, i) =>
      posting(String(i), {
        postedPay: {
          min: 18 + i,
          max: 26 + i,
          period: "hour",
          currency: "USD",
        },
      }),
    );
    expect(collectionRolePay(jobs.slice(0, 4))).toEqual([]);
    expect(collectionRolePay([...jobs.slice(0, 4), jobs[0]!])).toEqual([]);
    expect(
      collectionRolePay([
        ...jobs.slice(0, 4),
        { ...jobs[0]!, detailPath: "/jobs/duplicate-id" },
      ]),
    ).toEqual([]);
    expect(collectionRolePay(jobs)).toEqual([
      {
        role: "Registered Nurses",
        period: "hour",
        min: 18,
        max: 30,
        listings: 5,
      },
    ]);
    expect(collectionPayAnswer(jobs)).toContain(
      "$18.00–$30.00 an hour across 5 distinct postings",
    );
    expect(collectionPayAnswer(jobs)).toContain("not what workers earn");
  });

  it("never pools roles, currencies or units to clear the floor", () => {
    const jobs = Array.from({ length: 4 }, (_, i) => posting(String(i)));
    const extra = [
      posting("salary", {
        postedPay: {
          min: 60_000,
          max: 80_000,
          period: "year",
          currency: "USD",
        },
      }),
      posting("cad", {
        postedPay: { min: 20, max: 30, period: "hour", currency: "CAD" },
      }),
      posting("role", {
        occupation: {
          code: "41-2011.00",
          socCode: "41-2011",
          title: "Cashiers",
        },
      }),
      posting("unknown-role", { occupation: null }),
      posting("display-only", { pay: "$50.00 an hour", postedPay: null }),
      posting("unbounded", {
        postedPay: { min: 20, max: null, period: "hour", currency: "USD" },
      }),
      posting("implausible", {
        postedPay: { min: 0, max: 0, period: "hour", currency: "USD" },
      }),
    ];
    expect(collectionRolePay([...jobs, ...extra])).toEqual([]);
    expect(collectionPayAnswer([...jobs, ...extra])).toBeNull();
  });

  it("shows hourly and annual groups separately without annualizing rates", () => {
    const jobs = Array.from({ length: 5 }, (_, i) => [
      posting(`hour-${i}`),
      posting(`year-${i}`, {
        postedPay: {
          min: 50_000,
          max: 70_000,
          period: "year",
          currency: "USD",
        },
      }),
    ]).flat();
    expect(collectionRolePay(jobs)).toEqual([
      {
        role: "Registered Nurses",
        period: "hour",
        min: 20,
        max: 30,
        listings: 5,
      },
      {
        role: "Registered Nurses",
        period: "year",
        min: 50_000,
        max: 70_000,
        listings: 5,
      },
    ]);
  });
});

describe("dated collection summaries", () => {
  it("uses employer posting dates over seven Buffalo calendar days, including the DST boundary", () => {
    const jobs = [
      posting("start", { postedAt: "2026-10-31" }),
      posting("local-start", { postedAt: "2026-10-31T04:00:00Z" }),
      posting("today", { postedAt: "2026-11-06" }),
      posting("old", { postedAt: "2026-10-31T03:59:59Z" }),
      posting("future", { postedAt: "2026-11-07" }),
      posting("unknown", { postedAt: null, checkedAt: "2026-11-06T12:00:00Z" }),
      posting("invalid", { postedAt: "invalid" }),
    ];
    const projection = collectionWith(jobs);
    expect(collectionRecentPostings(projection)).toEqual({
      recent: 3,
      dated: 4,
      since: "2026-10-31",
      through: "2026-11-06",
    });
    expect(collectionSummary(projection)).toContain(
      "3 postings are dated in the last 7 days",
    );
  });

  it("does not call missing employer dates zero new jobs", () => {
    const summary = collectionSummary(
      collectionWith([posting("unknown", { postedAt: null })]),
    );
    expect(summary).toContain("Employer posting dates are not available.");
    expect(summary).not.toContain("0 postings");
  });

  it("links the employers hiring most to their hubs using only this collection's counts", () => {
    const jobs = [
      posting("a", { employer: "A", employerPath: "/jobs/employer/a" }),
      posting("b", { employer: "B", employerPath: "/jobs/employer/b" }),
      posting("c", { employer: "B", employerPath: "/jobs/employer/b" }),
    ];
    expect(collectionEmployerLinks(jobs)).toEqual([
      { href: "/jobs/employer/b", label: "B", count: 2 },
      { href: "/jobs/employer/a", label: "A", count: 1 },
    ]);
  });
});
