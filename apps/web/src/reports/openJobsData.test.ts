import { describe, expect, it } from "vitest";

import {
  JOB_HISTORY_CSV_HEADINGS,
  LIVE_JOBS_CSV_HEADINGS,
  jobHistoryCsv,
  liveJobsCsv,
  openJobsSummary,
  previewRows,
} from "./openJobsData";

import type { JobHistory, JobHistoryRecord } from "@/jobs/history/jobHistory";
import type { PublicJob } from "@/jobs/publicJobSchema";

const T0 = "2026-08-10T22:00:00.000Z";
const T1 = "2026-08-20T22:00:00.000Z";
const T2 = "2026-09-01T22:00:00.000Z";

function record(overrides: Partial<JobHistoryRecord>): JobHistoryRecord {
  return {
    sourceId: "acme",
    employer: "Acme",
    canonicalEmployer: "acme",
    title: "Analyst",
    regional: true,
    sector: "technology",
    workMode: "hybrid",
    seniority: null,
    degree: null,
    occupation: null,
    pay: null,
    intervals: [{ listedAt: T1, removedAt: T2 }],
    ...overrides,
  };
}

function history(jobs: Record<string, JobHistoryRecord>): JobHistory {
  return { updatedAt: T2, snapshots: [T0, T1, T2], jobs };
}

function publicJob(overrides: Partial<PublicJob> = {}): PublicJob {
  return {
    id: "acme:1",
    title: "Analyst",
    employer: "Acme",
    sector: "technology",
    workMode: "hybrid",
    employmentType: "full_time",
    postedAt: "2026-10-01",
    firstSeenAt: T2,
    deadline: null,
    checkedAt: T2,
    url: "https://acme.example/jobs/1",
    applicationUrl: "https://acme.example/jobs/1/apply",
    location: {
      display: "Buffalo, NY",
      city: "Buffalo",
      region: "NY",
      country: "US",
      workMode: "hybrid",
    },
    facts: {
      pay: null,
      experience: null,
      workMode: null,
      deadline: null,
      skills: [],
    },
    attributes: {
      workMode: null,
      degree: { value: "preferred", basis: "classified", confidence: 0.9 },
      seniority: null,
      builderFit: null,
    },
    source: { organization: "Acme" },
    ...overrides,
  } as PublicJob;
}

const rows = (text: string) => text.trimEnd().split("\n");

describe("jobHistoryCsv", () => {
  it("writes one row per listed span and blanks days for spans open at a source's first read", () => {
    const text = jobHistoryCsv(
      history({
        // Listed at the source's first read: real start unknown.
        "acme:old": record({ intervals: [{ listedAt: T0, removedAt: T2 }] }),
        // Listed, taken down, listed again.
        "acme:new": record({
          intervals: [
            { listedAt: T1, removedAt: T2 },
            { listedAt: T2, removedAt: null },
          ],
        }),
      }),
    );
    const lines = rows(text);
    expect(lines[0]).toBe(
      JOB_HISTORY_CSV_HEADINGS.map((heading) => `"${heading}"`).join(","),
    );
    expect(lines).toHaveLength(4);
    expect(lines.find((line) => line.startsWith('"acme:old"'))).toContain(
      '"","true"',
    );
    expect(lines.filter((line) => line.startsWith('"acme:new"'))[0]).toContain(
      '"12","false"',
    );
  });

  it("drops opted-out employers and implausible pay", () => {
    const text = jobHistoryCsv(
      history({
        "floe:1": record({ employer: "Floe", canonicalEmployer: "floe" }),
        "acme:1": record({
          pay: { min: 1, max: 1, period: "year", currency: "USD" },
        }),
      }),
    );
    expect(text).not.toContain("Floe");
    expect(rows(text)[1]).toContain('"","","","",');
  });
});

describe("liveJobsCsv", () => {
  it("publishes only pay the posting states, with its basis columns", () => {
    const stated = publicJob({
      facts: {
        pay: {
          value: { min: 60000, max: 70000, period: "year", currency: "USD" },
          quote: "$60,000 - $70,000",
          origin: "description",
        },
        experience: null,
        workMode: null,
        deadline: null,
        skills: [],
      },
    } as Partial<PublicJob>);
    const unstated = publicJob({ id: "acme:2" });
    const lines = rows(
      liveJobsCsv([
        { job: stated, scope: "wny" },
        { job: unstated, scope: "remote-us" },
      ]),
    );
    expect(lines[0]).toBe(
      LIVE_JOBS_CSV_HEADINGS.map((heading) => `"${heading}"`).join(","),
    );
    expect(lines[1]).toContain('"60000","70000","year","USD"');
    expect(lines[1]).toContain('"preferred","classified"');
    expect(lines[2]).toContain('"remote-us"');
    expect(lines[2]).toContain('"","","",""');
  });
});

describe("openJobsSummary", () => {
  it("counts WNY postings only and withholds sector medians below the sample floor", () => {
    const jobs = Object.fromEntries([
      // Defines the source's first read so the spans below count.
      [
        "acme:first",
        record({ intervals: [{ listedAt: T0, removedAt: null }] }),
      ],
      ["remote:1", record({ regional: false })],
      ...Array.from({ length: 10 }, (_, index) => [
        `acme:${index}`,
        record({ degree: "not_required" }),
      ]),
      ["acme:health", record({ sector: "healthcare", degree: "required" })],
    ]);
    const summary = openJobsSummary({
      history: history(jobs),
      live: [
        { job: publicJob(), scope: "wny" },
        { job: publicJob({ id: "acme:9" }), scope: "remote-us" },
      ],
      asOf: T2,
      sources: { total: 2, healthy: 2 },
    });
    expect(summary.history.postings).toBe(12);
    expect(summary.history.since).toBe("2026-08-10");
    expect(summary.daysListed.all).toEqual({ days: 12, postings: 11 });
    expect(summary.daysListed.bySector).toEqual([
      { sector: "technology", days: 12, postings: 10 },
    ]);
    expect(summary.degree).toEqual({
      required: 1,
      preferred: 0,
      notRequired: 10,
    });
    expect(summary.live).toMatchObject({
      jobs: 2,
      wnyJobs: 1,
      employers: 1,
      payPosted: { count: 0, of: 1 },
    });
  });
});

describe("previewRows", () => {
  it("takes the newest WNY job at each of the largest employers", () => {
    const job = (id: string, employer: string, firstSeenAt: string) =>
      publicJob({ id, employer, firstSeenAt });
    const rows = previewRows(
      [
        { job: job("a1", "Acme", "2026-10-01T00:00:00Z"), scope: "wny" },
        { job: job("a2", "Acme", "2026-10-03T00:00:00Z"), scope: "wny" },
        { job: job("b1", "Bolt", "2026-10-05T00:00:00Z"), scope: "wny" },
        {
          job: job("r1", "Remote Co", "2026-10-09T00:00:00Z"),
          scope: "remote-us",
        },
        {
          job: job("r2", "Remote Co", "2026-10-09T00:00:00Z"),
          scope: "remote-us",
        },
        {
          job: job("r3", "Remote Co", "2026-10-09T00:00:00Z"),
          scope: "remote-us",
        },
      ],
      2,
    );
    expect(rows.map((row) => row.id)).toEqual(["a2", "b1"]);
  });
});
