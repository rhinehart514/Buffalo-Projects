import { type JobPay } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { getEntryLevelItJobs } from "./entryLevelItJobs";
import { formatPay } from "@/jobs/listingTrust";

import { findCredential } from "@/jobs/credentials";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import type { PublishedJob } from "@/jobs/schema";

function job(
  id: string,
  title: string,
  employer: string,
  {
    pay = null,
    postedAt = null,
    skills = [],
  }: { pay?: JobPay | null; postedAt?: string | null; skills?: string[] } = {},
): PublishedJob {
  const base = publishedJob(
    normalizeJobPosting({
      sourceId: "test-source",
      externalId: id,
      title,
      employer,
      applicationUrl: `https://example.com/jobs/${id}`,
      freshness: "current",
      postedAt,
    }),
    "2026-09-25T12:00:00.000Z",
    "checked-at-source",
  );
  return {
    ...base,
    facts: {
      ...base.facts,
      pay: pay ? { value: pay, quote: "pay", origin: "description" } : null,
      skills: skills.map((value) => ({
        value,
        requirement: "required",
        quote: value,
      })),
    },
  };
}

const hourly = (min: number, max: number): JobPay => ({
  min,
  max,
  period: "hour",
  currency: "USD",
});

const JOBS = [
  job("a", "Help Desk Technician", "Acme", {
    pay: hourly(18, 21),
    postedAt: "2026-09-01",
  }),
  job("b", "Desktop Support Specialist", "Acme", {
    pay: hourly(20, 24),
    postedAt: "2026-09-20",
  }),
  job("c", "Operations Analyst", "Beta Bank", { skills: ["tcp/ip"] }),
  job("d", "Warehouse Associate", "Gamma"),
];

describe("entry-level IT jobs", () => {
  it("lists trainee-ready openings newest first, with first-seen fallback", () => {
    const data = getEntryLevelItJobs(JOBS, {
      "test-source:c": {
        firstSeenAt: "2026-09-24T12:00:00.000Z",
        removedAt: null,
      },
    });
    expect(data.total).toBe(3);
    expect(data.openings.map(({ title }) => title)).toEqual([
      "Operations Analyst",
      "Desktop Support Specialist",
      "Help Desk Technician",
    ]);
    expect(data.openings[0]?.listedAt).toEqual({
      date: "2026-09-24T12:00:00.000Z",
      basis: "first-seen",
    });
    expect(data.openings[0]?.matchedSkills).toEqual(["tcp/ip"]);
    expect(data.openings[1]?.supportTitle).toBe(true);
  });

  it("groups employers with a pay range per period", () => {
    const { employers } = getEntryLevelItJobs(JOBS, {});
    expect(
      employers.map(({ employer, openings }) => [employer, openings.length]),
    ).toEqual([
      ["Acme", 2],
      ["Beta Bank", 1],
    ]);
    expect(employers[0]?.payRanges.map(formatPay)).toEqual([
      "$18.00–$24.00 an hour",
    ]);
    expect(employers[1]?.payRanges).toEqual([]);
  });

  it("narrows by credential while keeping every credential's count", () => {
    const data = getEntryLevelItJobs(
      JOBS,
      {},
      findCredential("comptia-network-plus"),
    );
    expect(data.openings.map(({ title }) => title)).toEqual([
      "Operations Analyst",
    ]);
    expect(data.credentialCounts.get("comptia-network-plus")).toBe(1);
    expect(data.credentialCounts.get("per-scholas")).toBe(3);
  });

  it("formats single amounts and yearly pay", () => {
    expect(
      formatPay({ min: 52000, max: null, period: "year", currency: "USD" }),
    ).toBe("$52,000 a year");
  });
});
