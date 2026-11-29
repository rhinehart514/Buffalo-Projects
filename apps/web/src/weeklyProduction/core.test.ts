import { describe, expect, it } from "vitest";

import { outputDetailsSchema, productionRecordSchema } from "./contracts";
import { outputFingerprint, publicOutput, validateOutputDates } from "./core";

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
  sourceFingerprint: outputFingerprint(details),
  approvedAt: now.toISOString(),
});

describe("weekly production", () => {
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
      sourceFingerprint: outputFingerprint({ ...details, opened }),
    });
    expect(publicOutput(both)).toMatchObject({ shipped: true, opened: true });
  });
  it("exposes no owner IDs, private references or publication drafts", () => {
    expect(publicOutput({ ...record, publication: "withdrawn" })).toBeNull();
    expect(publicOutput({ ...record, approvedAt: null })).toBeNull();
    // Words changed after approval, with no new approval, are not shown.
    expect(
      publicOutput({
        ...record,
        details: { ...details, result: "A result nobody approved." },
      }),
    ).toBeNull();
    expect(JSON.stringify(publicOutput(record))).not.toContain("ownerId");
    expect(JSON.stringify(publicOutput(record))).not.toContain(
      "sourceFingerprint",
    );
  });
});
