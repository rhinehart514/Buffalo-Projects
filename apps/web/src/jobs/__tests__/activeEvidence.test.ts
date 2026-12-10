import "@/lib/http/testRobots";

import { describe, expect, it } from "vitest";

import {
  isJobEvidenceCurrent,
  isPostingActiveAtRead,
  MAX_JOB_EVIDENCE_AGE_MS,
  parseActiveDeadline,
  withoutDateZone,
} from "@/jobs/activeEvidence";

const READ_AT = new Date("2026-08-10T12:00:00.000Z");

describe("active evidence gate", () => {
  it("requires current freshness and allows a missing or rolling deadline", () => {
    expect(
      isPostingActiveAtRead({ freshness: "current", deadline: null }, READ_AT),
    ).toBe(true);
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: "Open until filled" },
        READ_AT,
      ),
    ).toBe(true);
    expect(
      isPostingActiveAtRead({ freshness: "unknown", deadline: null }, READ_AT),
    ).toBe(false);
    expect(
      isPostingActiveAtRead({ freshness: "stale", deadline: null }, READ_AT),
    ).toBe(false);
  });

  it("keeps an exact date active through its Buffalo deadline day", () => {
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: "2026-08-10" },
        new Date("2026-08-10T23:59:59.999Z"),
      ),
    ).toBe(true);
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: "2026-08-10" },
        new Date("2026-08-11T04:00:00.000Z"),
      ),
    ).toBe(false);
    expect(parseActiveDeadline("2024-02-29")?.dateOnly).toBe(true);
  });

  it("reads a date with a zone, as TalentBrew states validThrough, as that date", () => {
    expect(parseActiveDeadline("2027-02-09-08:00")).toMatchObject({
      dateOnly: true,
      year: 2027,
      month: 2,
      day: 9,
    });
    expect(parseActiveDeadline("2027-02-09Z")?.dateOnly).toBe(true);
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: "2026-08-10-08:00" },
        READ_AT,
      ),
    ).toBe(true);
    expect(withoutDateZone("2027-02-09-08:00")).toBe("2027-02-09");
    expect(withoutDateZone("2027-02-09T17:00:00-05:00")).toBe(
      "2027-02-09T17:00:00-05:00",
    );
    expect(withoutDateZone(null)).toBeNull();
    expect(parseActiveDeadline("2027-02-30-08:00")).toBeNull();
  });

  it("accepts zoned and Buffalo-local ISO datetimes", () => {
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: "2026-08-10T13:00:00Z" },
        READ_AT,
      ),
    ).toBe(true);
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: "2026-08-10T13:00:00-04:00" },
        READ_AT,
      ),
    ).toBe(true);
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: "2026-08-10T13:00:00" },
        READ_AT,
      ),
    ).toBe(true);
  });

  it("accepts written calendar dates and rejects impossible dates, times, and offsets", () => {
    expect(parseActiveDeadline("August 10, 2026")?.dateOnly).toBe(true);
    const invalid = [
      "2026-02-29",
      "2026-04-31",
      "2026-08-10T24:00:00Z",
      "2026-08-10T23:60:00Z",
      "2026-08-10T23:59:60Z",
      "2026-08-10T23:59:00+24:00",
      "2026-08-10 23:59 ET",
    ];

    for (const deadline of invalid) {
      expect(parseActiveDeadline(deadline), deadline).toBeNull();
      expect(
        isPostingActiveAtRead({ freshness: "current", deadline }, READ_AT),
        deadline,
      ).toBe(false);
    }
  });

  it("closes a job whose deadline fact has passed, even with no source deadline", () => {
    const withFact = (value: string) => ({
      freshness: "current",
      deadline: null,
      facts: { deadline: { value } },
    });
    expect(isPostingActiveAtRead(withFact("2026-08-09"), READ_AT)).toBe(false);
    expect(isPostingActiveAtRead(withFact("2026-08-10"), READ_AT)).toBe(true);
    expect(
      isPostingActiveAtRead(
        { ...withFact("2026-09-01"), deadline: "2026-08-01" },
        READ_AT,
      ),
    ).toBe(false);
    expect(
      isPostingActiveAtRead(
        { freshness: "current", deadline: null, facts: { deadline: null } },
        READ_AT,
      ),
    ).toBe(true);
  });

  it("expires source observations after the bounded evidence window", () => {
    const checkedAt = new Date(
      READ_AT.getTime() - MAX_JOB_EVIDENCE_AGE_MS,
    ).toISOString();

    expect(isJobEvidenceCurrent(checkedAt, READ_AT)).toBe(true);
    expect(
      isJobEvidenceCurrent(checkedAt, new Date(READ_AT.getTime() + 1)),
    ).toBe(false);
    expect(
      isJobEvidenceCurrent(
        new Date(READ_AT.getTime() + 1).toISOString(),
        READ_AT,
      ),
    ).toBe(false);
    expect(isJobEvidenceCurrent("not-a-date", READ_AT)).toBe(false);
  });

  it("treats a calendar-date read as the end of that UTC day", () => {
    expect(isJobEvidenceCurrent("2026-08-10T18:00:00.000Z", "2026-08-10")).toBe(
      true,
    );
  });
});
