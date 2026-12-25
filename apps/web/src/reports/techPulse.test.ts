import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { TECH_PULSE_EDITIONS } from "./techPulseEditions";
import {
  buildTechPulseEdition,
  pulsePeriod,
  TECH_PULSE_CSV_HEADINGS,
  techPulseCsv,
} from "./techPulse";

import type { JobHistory, JobHistoryRecord } from "@/jobs/history/jobHistory";

const SEP_24 = "2026-09-24T15:00:00.000Z";
const SEP_25 = "2026-09-25T15:00:00.000Z";
const SEP_28 = "2026-09-28T15:00:00.000Z";
const OCT_02 = "2026-10-02T15:00:00.000Z";
const OCT_20 = "2026-10-20T15:00:00.000Z";
const OCT_31 = "2026-10-31T15:00:00.000Z";

const DEVELOPER = { code: "15-1252.00", title: "Software Developers" };
const SUPPORT = {
  code: "15-1232.00",
  title: "Computer User Support Specialists",
};
const NURSE = { code: "29-1141.00", title: "Registered Nurses" };

function record(
  spans: Array<[listedAt: string, removedAt: string | null]>,
  overrides: Partial<JobHistoryRecord> = {},
): JobHistoryRecord {
  return {
    sourceId: "acme",
    employer: "Acme Corp",
    canonicalEmployer: "acme",
    title: "Engineer",
    regional: true,
    sector: "technology",
    workMode: "hybrid",
    seniority: "mid",
    degree: null,
    occupation: DEVELOPER,
    pay: { min: 90_000, max: 110_000, period: "year", currency: "USD" },
    intervals: spans.map(([listedAt, removedAt]) => ({ listedAt, removedAt })),
    ...overrides,
  };
}

// Acme and the hospital were collected from September 24; Bolt was first
// collected October 20, so its postings that day are coverage, not hiring.
const HISTORY: JobHistory = {
  updatedAt: OCT_31,
  snapshots: [SEP_24, SEP_25, SEP_28, OCT_02, OCT_20, OCT_31],
  jobs: {
    "acme:dev": record([[SEP_24, null]]),
    "acme:dev-2": record([[SEP_25, OCT_20]], { seniority: "entry" }),
    "acme:support": record([[OCT_02, null]], {
      occupation: SUPPORT,
      seniority: "entry",
      workMode: "onsite",
      pay: { min: 22, max: 26, period: "hour", currency: "USD" },
    }),
    "acme:uncoded": record([[SEP_24, null]], {
      occupation: null,
      seniority: null,
    }),
    "hospital:nurse": record([[SEP_24, OCT_02]], {
      sourceId: "hospital",
      employer: "General Hospital",
      canonicalEmployer: "general hospital",
      sector: "healthcare",
      occupation: NURSE,
      workMode: "onsite",
      pay: null,
    }),
    "bolt:dev": record([[OCT_20, null]], {
      sourceId: "bolt",
      employer: "Bolt",
      canonicalEmployer: "bolt",
      workMode: "remote",
    }),
    "startup:remote": record([[SEP_24, null]], {
      sourceId: "43north-jobs-43north-org-jobs",
      employer: "Faraway Inc",
      canonicalEmployer: "faraway",
      regional: false,
    }),
  },
};

const identity = (edition: string) => ({
  edition,
  publishedOn: "2026-11-03",
  rebuiltOn: "2026-11-03",
  sourceCommit: "abc123",
});

describe("pulsePeriod", () => {
  it("reads the baseline from the last comparable September snapshot", () => {
    expect(pulsePeriod(HISTORY, "2026-09")).toEqual({
      kind: "baseline",
      period: { from: "2026-09-28", to: "2026-09-28" },
    });
  });

  it("reads a monthly edition over the whole month once it has ended", () => {
    expect(pulsePeriod(HISTORY, "2026-10")).toEqual({
      kind: "monthly",
      period: { from: "2026-10-01", to: "2026-10-31" },
    });
    expect(() =>
      pulsePeriod(
        { ...HISTORY, snapshots: HISTORY.snapshots.slice(0, -1) },
        "2026-10",
      ),
    ).toThrow(/has not ended/);
  });

  it("refuses editions before the baseline", () => {
    expect(() => pulsePeriod(HISTORY, "2026-08")).toThrow(/before/);
  });
});

describe("buildTechPulseEdition", () => {
  it("builds a baseline of listed postings with no movement", () => {
    const edition = buildTechPulseEdition(HISTORY, identity("2026-09"));

    expect(edition).toMatchObject({
      kind: "baseline",
      monthLabel: "September 2026",
      snapshotAt: SEP_28,
      coding: { tech: 2, other: 1, uncoded: 1 },
    });
    // The 43North portfolio posting outside WNY is never counted.
    expect(edition.all.active).toBe(4);
    expect(edition.tech.active).toBe(2);
    expect(edition.tech.movement).toBeNull();
    expect(edition.tech.employers[0]).toMatchObject({
      label: "Acme Corp",
      active: 2,
      opened: null,
      closed: null,
    });
    expect(edition.coverage).toEqual({
      sources: 2,
      employers: [
        { label: "Acme Corp", active: 3 },
        { label: "General Hospital", active: 1 },
      ],
    });
  });

  it("counts a month's tech movement without onboarded coverage", () => {
    const edition = buildTechPulseEdition(HISTORY, identity("2026-10"));

    expect(edition.kind).toBe("monthly");
    expect(edition.observedDays).toBe(3);
    expect(edition.days).toBe(31);
    expect(edition.tech.movement).toEqual({
      opened: 1,
      reopened: 0,
      closed: 1,
      onboarded: 1,
    });
    expect(edition.all.movement).toMatchObject({ opened: 1, closed: 2 });
    expect(edition.tech.active).toBe(4);
    expect(edition.tech.activeAtEnd).toBe(3);
    expect(
      edition.tech.occupations.map((group) => [group.label, group.active]),
    ).toEqual([
      ["Software Developers", 3],
      ["Computer User Support Specialists", 1],
    ]);
    expect(
      edition.tech.seniority.map((group) => [group.value, group.active]),
    ).toEqual([
      ["entry", 2],
      ["mid", 2],
    ]);
    expect(edition.tech.pay).toEqual({
      disclosedShare: 1,
      medianAnnual: 100_000,
    });
  });

  it("writes one CSV line per table row with blank movement in the baseline", () => {
    const edition = buildTechPulseEdition(HISTORY, identity("2026-09"));
    const [headings, ...rows] = techPulseCsv(edition).trim().split("\n");

    expect(headings).toBe(
      TECH_PULSE_CSV_HEADINGS.map((heading) => `"${heading}"`).join(","),
    );
    expect(rows[0]).toBe(
      '"2026-09","tech","total","","","2","","","1","100000"',
    );
    expect(rows).toContain(
      '"2026-09","tech","occupations","15-1252.00","Software Developers","2","","","1","100000"',
    );
    expect(rows).toContain(
      '"2026-09","all","occupation_coding","","uncoded","1","","","",""',
    );
    expect(rows.at(-1)).toBe(
      '"2026-09","all","coverage","","General Hospital","1","","","",""',
    );
  });
});

describe("frozen editions", () => {
  it("match their CSV tables", () => {
    for (const edition of TECH_PULSE_EDITIONS) {
      const csv = readFileSync(
        join(
          process.cwd(),
          "public",
          "reports",
          `tech-hiring-pulse-${edition.edition}.csv`,
        ),
        "utf8",
      );
      expect(csv).toBe(techPulseCsv(edition));
    }
  });
});
