import { describe, expect, it } from "vitest";

import { outputDetailsSchema, productionRecordSchema } from "./contracts";
import { productionLedger, publicOutput, validateOutputDates } from "./core";

import { addDays, calendarDay, weekStart } from "@/building/calendar";

const now = new Date("2026-10-20T02:00:00.000Z");
const details = outputDetailsSchema.parse({
  week: "2026-10-12",
  title: "A delivered test fixture",
  result: "A user can run the working result.",
  qualifiedOn: "2026-10-18",
  artifactUrl: "https://example.org/result",
  artifactVersion: "v1",
  maintainer: "Fixture operator",
  shipment: {
    deliveryEvidenceUrl: "https://example.org/evidence",
    usableResult: true,
  },
  opened: null,
});
const record = productionRecordSchema.parse({
  id: "fixture",
  ownerId: "owner",
  revision: 1,
  createdAt: now.toISOString(),
  updatedAt: now.toISOString(),
  project: { ownerId: "owner", projectId: "project" },
  details,
  publication: "published",
  sourceFingerprint: "fixture-hash",
  approvedAt: now.toISOString(),
});

describe("weekly production", () => {
  it("uses Buffalo calendar weeks across UTC midnight and DST", () => {
    expect(calendarDay(new Date("2026-10-19T02:00:00Z"))).toBe("2026-10-18");
    expect(weekStart("2026-10-18")).toBe("2026-10-12");
    expect(addDays("2026-10-26", 7)).toBe("2026-11-02");
    expect(() => calendarDay(new Date("invalid"))).toThrow();
    expect(() => addDays("2026-02-30", 1)).toThrow();
  });
  it("requires actual qualifying evidence and safe artifact links", () => {
    expect(
      outputDetailsSchema.safeParse({
        ...details,
        shipment: null,
        opened: null,
      }).success,
    ).toBe(false);
    expect(
      outputDetailsSchema.safeParse({
        ...details,
        artifactUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false);
    expect(
      outputDetailsSchema.safeParse({
        ...details,
        opened: { sourceUrl: "https://example.org" },
      }).success,
    ).toBe(false);
    expect(() =>
      validateOutputDates({ ...details, qualifiedOn: "2026-10-20" }, now),
    ).toThrow();
    expect(() =>
      validateOutputDates({ ...details, week: "2026-10-13" }, now),
    ).toThrow();
    expect(() => validateOutputDates(details, now)).not.toThrow();
  });
  it("allows one output to be both shipped and opened", () => {
    const opened = {
      sourceUrl: "https://example.org/src",
      license: "MIT",
      licenseUrl: "https://example.org/license",
      readmeUrl: "https://example.org/readme",
      instructionsUrl: "https://example.org/setup",
      limitations: "Fixture scope only",
      contributionUrl: "https://example.org/issues",
      rightsConfirmed: true,
      cleanCheckoutVerified: true,
    };
    const both = productionRecordSchema.parse({
      ...record,
      details: { ...details, opened },
    });
    expect(publicOutput(both)).toMatchObject({ shipped: true, opened: true });
  });
  it("exposes no owner IDs, private references or publication drafts", () => {
    expect(publicOutput({ ...record, publication: "withdrawn" })).toBeNull();
    expect(publicOutput({ ...record, approvedAt: null })).toBeNull();
    expect(JSON.stringify(publicOutput(record))).not.toContain("ownerId");
    expect(JSON.stringify(publicOutput(record))).not.toContain(
      "sourceFingerprint",
    );
  });
  it("does not fabricate successful weeks or hide late recording", () => {
    const weeks = productionLedger([record], "2026-10-05", 4, now);
    expect(weeks.map((week) => week.status)).toEqual([
      "missed",
      "shipped",
      "pending",
      "upcoming",
    ]);
    expect(weeks[1]?.outputs[0]?.recordedAt).toBe(record.createdAt);
    expect(() => productionLedger([], "2026-10-05", 53, now)).toThrow();
  });
});
