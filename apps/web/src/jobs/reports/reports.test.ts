import { describe, expect, it } from "vitest";

import { summarizeJobReports } from "./aggregate";
import { JobReportInputSchema, type JobReportRecord } from "./schema";
import { createJobReportStore, hashReporter, jobReportSalt } from "./store";

const record = (overrides: Partial<JobReportRecord> = {}): JobReportRecord => ({
  jobId: "acv-auctions-account-support-abc123",
  jobRecordId: "43north-jobs-43north-org-jobs:40335",
  employer: "ACV Auctions",
  sourceId: "43north-jobs-43north-org-jobs",
  sourceOrganization: "43North",
  reason: "closed",
  note: null,
  createdAt: "2026-10-15T12:00:00.000Z",
  ipHash: "hash-a",
  ...overrides,
});

describe("JobReportInputSchema", () => {
  it("accepts a reason with no note and normalizes an empty note to null", () => {
    expect(
      JobReportInputSchema.parse({ jobId: "job-1", reason: "wrong-pay" }),
    ).toEqual({ jobId: "job-1", reason: "wrong-pay", note: null, website: "" });
    expect(
      JobReportInputSchema.parse({
        jobId: "job-1",
        reason: "other",
        note: "  ",
      }).note,
    ).toBeNull();
  });

  it("rejects unknown reasons, long notes, and client-supplied employers", () => {
    expect(
      JobReportInputSchema.safeParse({ jobId: "job-1", reason: "spam" })
        .success,
    ).toBe(false);
    expect(
      JobReportInputSchema.safeParse({
        jobId: "job-1",
        reason: "other",
        note: "x".repeat(501),
      }).success,
    ).toBe(false);
    expect(
      JobReportInputSchema.safeParse({
        jobId: "job-1",
        reason: "other",
        employer: "Someone else",
      }).success,
    ).toBe(false);
  });
});

describe("reporter hashing", () => {
  it("is keyed, stable, and never contains the identifier", () => {
    const first = hashReporter("ip:203.0.113.9", "salt-1");
    expect(first).toMatch(/^[0-9a-f]{64}$/u);
    expect(first).not.toContain("203.0.113.9");
    expect(hashReporter("ip:203.0.113.9", "salt-1")).toBe(first);
    expect(hashReporter("ip:203.0.113.9", "salt-2")).not.toBe(first);
  });

  it("uses the configured salt, else one random key per process", () => {
    expect(jobReportSalt({ JOB_REPORT_IP_SALT: " configured " })).toBe(
      "configured",
    );
    const fallback = jobReportSalt({});
    expect(fallback.length).toBeGreaterThan(20);
    expect(jobReportSalt({})).toBe(fallback);
  });
});

describe("createJobReportStore", () => {
  it("validates before writing", async () => {
    const rows: { id: string; data: JobReportRecord }[] = [];
    const store = createJobReportStore({
      add: async (data) => {
        rows.push({ id: `report-${rows.length + 1}`, data });
      },
      listSince: async (since, limit) =>
        rows.filter(({ data }) => data.createdAt >= since).slice(0, limit),
    });
    await store.save(record());
    await expect(
      store.save({ ...record(), note: "x".repeat(501) }),
    ).rejects.toThrow();
    await expect(
      store.listSince("2026-10-01T00:00:00.000Z", 10),
    ).resolves.toEqual({
      reports: [{ ...record(), id: "report-1" }],
      truncated: false,
    });
  });

  it("drops malformed documents and reports truncation", async () => {
    const store = createJobReportStore({
      add: async () => {
        throw new Error("Read-only fixture");
      },
      listSince: async () => [
        { id: "a", data: record() },
        { id: "b", data: { reason: "closed" } },
      ],
    });
    await expect(
      store.listSince("2026-10-01T00:00:00.000Z", 2),
    ).resolves.toEqual({
      reports: [{ ...record(), id: "a" }],
      truncated: true,
    });
  });
});

describe("summarizeJobReports", () => {
  it("groups by employer and source with distinct listings and reporters", () => {
    const summary = summarizeJobReports(
      [
        { ...record(), id: "1" },
        {
          ...record({
            reason: "wrong-pay",
            jobId: "other-listing",
            createdAt: "2026-10-16T09:00:00.000Z",
          }),
          id: "2",
        },
        { ...record({ ipHash: "hash-b" }), id: "3" },
        {
          ...record({
            employer: "Wegmans",
            sourceId: "wegmans-workday",
            sourceOrganization: "Wegmans",
            reason: "not-real",
            note: "Posted twice",
          }),
          id: "4",
        },
      ],
      { since: "2026-10-09T00:00:00.000Z", days: 7, truncated: false },
    );
    expect(summary.total).toBe(4);
    expect(summary.reasons).toMatchObject({
      closed: 2,
      "wrong-pay": 1,
      "not-real": 1,
      other: 0,
    });
    expect(summary.groups[0]).toMatchObject({
      employer: "ACV Auctions",
      total: 3,
      listings: 2,
      reporters: 2,
      latestAt: "2026-10-16T09:00:00.000Z",
    });
    expect(summary.groups[1]).toMatchObject({ employer: "Wegmans", total: 1 });
    expect(summary.recent[0]?.id).toBe("2");
    expect(summary.recent[0]).not.toHaveProperty("ipHash");
    // Buffalo days across the window, quiet days included as zeros.
    expect(summary.byDay).toHaveLength(8);
    expect(summary.byDay?.[0]).toEqual({ date: "2026-10-08", total: 0 });
    expect(summary.byDay?.at(-1)).toEqual({ date: "2026-10-15", total: 3 });
  });
});
