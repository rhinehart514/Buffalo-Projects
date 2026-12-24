import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  jobsEditionMonthLabel,
  jobsEditionPath,
  jobsEditionSlug,
  legacyJobsEditionPath,
} from "./jobsEditionPaths";
import {
  renderJobsEditionFiles,
  renderJobsEditionIndex,
} from "./jobsEditionRegistry";
import { monthlyEditionDecision, previousMonth } from "./jobsEditionSchedule";

import { JOBS_EDITION_INDEX } from "@/data/reports/jobsEditionIndex";
import { JOBS_EDITIONS } from "@/reports/editions";

describe("monthly jobs edition schedule", () => {
  it("is due for the month before today, across the new year", () => {
    expect(previousMonth("2026-11-01")).toBe("2026-10");
    expect(previousMonth("2026-11-30")).toBe("2026-10");
    expect(previousMonth("2027-01-02")).toBe("2026-12");
  });

  it("freezes October on November 1 from the October 31 snapshot", () => {
    expect(
      monthlyEditionDecision({
        today: "2026-11-01",
        published: ["2026-08", "2026-09"],
        snapshotGeneratedAt: "2026-10-31T11:17:15.000Z",
      }),
    ).toEqual({ build: true, edition: "2026-10" });
  });

  it("never rebuilds a published month", () => {
    expect(
      monthlyEditionDecision({
        today: "2026-11-02",
        published: ["2026-09", "2026-10"],
        snapshotGeneratedAt: "2026-11-01T11:17:15.000Z",
      }),
    ).toMatchObject({ build: false, reason: "already published" });
  });

  it("allows a snapshot from the first days of the next month", () => {
    expect(
      monthlyEditionDecision({
        today: "2026-11-03",
        published: [],
        snapshotGeneratedAt: "2026-11-02T11:17:15.000Z",
      }),
    ).toEqual({ build: true, edition: "2026-10" });
  });

  it("skips a snapshot that would describe a different month", () => {
    expect(
      monthlyEditionDecision({
        today: "2026-11-20",
        published: [],
        snapshotGeneratedAt: "2026-11-19T11:17:15.000Z",
      }),
    ).toMatchObject({ build: false, edition: "2026-10" });
    expect(
      monthlyEditionDecision({
        today: "2026-11-01",
        published: [],
        snapshotGeneratedAt: "2026-09-30T11:17:15.000Z",
      }),
    ).toMatchObject({ build: false, edition: "2026-10" });
    // A stalled refresh: the newest snapshot is from mid-October.
    expect(
      monthlyEditionDecision({
        today: "2026-11-01",
        published: [],
        snapshotGeneratedAt: "2026-10-23T11:17:15.000Z",
      }),
    ).toMatchObject({ build: false, edition: "2026-10" });
    expect(
      monthlyEditionDecision({
        today: "2026-11-01",
        published: [],
        snapshotGeneratedAt: "2026-10-25T11:17:15.000Z",
      }),
    ).toEqual({ build: true, edition: "2026-10" });
  });

  it("reads the snapshot day in Buffalo, not UTC", () => {
    // 00:30 UTC on November 4 is still November 3 in Buffalo.
    expect(
      monthlyEditionDecision({
        today: "2026-11-04",
        published: [],
        snapshotGeneratedAt: "2026-11-04T00:30:00.000Z",
      }),
    ).toEqual({ build: true, edition: "2026-10" });
  });
});

describe("jobs edition addresses", () => {
  it("moves the first editions' URLs to their month pages", () => {
    expect(legacyJobsEditionPath("/reports/buffalo-jobs-september-2026")).toBe(
      "/reports/buffalo-jobs/2026-09",
    );
    expect(legacyJobsEditionPath("/reports/buffalo-jobs-august-2026/")).toBe(
      "/reports/buffalo-jobs/2026-08",
    );
    expect(
      legacyJobsEditionPath("/reports/buffalo-jobs-september-2026.csv"),
    ).toBeNull();
    expect(
      legacyJobsEditionPath("/reports/buffalo-jobs-smarch-2026"),
    ).toBeNull();
    expect(legacyJobsEditionPath("/reports/buffalo-jobs")).toBeNull();
  });

  it("names a month the way the frozen editions do", () => {
    for (const edition of JOBS_EDITIONS) {
      expect(jobsEditionSlug(edition.edition)).toBe(edition.slug);
      expect(jobsEditionMonthLabel(edition.edition)).toBe(edition.monthLabel);
    }
    expect(jobsEditionPath("2026-10")).toBe("/reports/buffalo-jobs/2026-10");
  });
});

describe("jobs edition registry", () => {
  it("indexes exactly the editions the pages read", () => {
    expect(
      JOBS_EDITION_INDEX.map(({ edition, publishedOn, rebuiltOn }) => ({
        edition,
        publishedOn,
        rebuiltOn,
      })),
    ).toEqual(
      [...JOBS_EDITIONS]
        .reverse()
        .map(({ edition, publishedOn, rebuiltOn }) => ({
          edition,
          publishedOn,
          rebuiltOn,
        })),
    );
  });

  it("registers every frozen edition's file, oldest first", () => {
    const files = renderJobsEditionFiles(JOBS_EDITIONS);
    const fileOf = new Map(
      [...files.matchAll(/^import (\w+) from "(.+)";$/gmu)].map(
        ([, name, file]) => [name, file],
      ),
    );
    const listed = /JOBS_EDITION_FILES.*= \[(.*)\];/u.exec(files)?.[1] ?? "";
    const months = JOBS_EDITIONS.map(({ edition }) => edition).sort();
    expect(listed.split(", ").map((name) => fileOf.get(name))).toEqual(
      months.map((month) => `./jobs-${month}.json`),
    );
    expect(fileOf.size).toBe(months.length);
  });

  it("indexes editions oldest first without the editions themselves", () => {
    const index = renderJobsEditionIndex(JOBS_EDITIONS);
    const entries = z
      .array(
        z.strictObject({
          edition: z.string(),
          slug: z.string(),
          monthLabel: z.string(),
          publishedOn: z.string(),
          rebuiltOn: z.string(),
          openings: z.number(),
        }),
      )
      .parse(JSON.parse(/= (\[.*\]);/su.exec(index)?.[1] ?? "null"));
    expect(entries.map(({ edition }) => edition)).toEqual(
      JOBS_EDITIONS.map(({ edition }) => edition).sort(),
    );
  });
});
