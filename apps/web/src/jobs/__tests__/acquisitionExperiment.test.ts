import { describe, expect, it } from "vitest";

import {
  compareSourceObservation,
  summarizeAcquisition,
  type AcquisitionObservation,
} from "../acquisitionExperiment";

const row: AcquisitionObservation = {
  strategy: "employer-first",
  employer: "Employer",
  sourceUrl: "https://example.com/jobs",
  applicationUrl: "https://example.com/jobs/1",
  externalId: "1",
  policyStatus: "quarantine",
  observedAt: "2026-11-04T00:00:00Z",
};
describe("acquisition experiment accounting", () => {
  it("matches Lever application and canonical posting URLs", () => {
    const input = {
      ...row,
      applicationUrl: "https://jobs.lever.co/company/123/apply",
      policyStatus: "reviewed-allowed" as const,
      policyEvidenceUrl: "https://github.com/lever/postings-api",
    };
    expect(
      summarizeAcquisition([input], ["https://jobs.lever.co/company/123"], true)
        .strategies[0].verifiedNetNewJobs,
    ).toBe(0);
  });
  it("deduplicates tracking variants across strategies without inventing exclusive yield", () => {
    const result = summarizeAcquisition(
      [
        row,
        {
          ...row,
          strategy: "job-first",
          applicationUrl: row.applicationUrl + "?utm_source=search#top",
        },
      ],
      [],
      true,
    );
    expect(result.uniqueObservedJobs).toBe(1);
    expect(result.strategies.map((s) => s.exclusiveObservedJobs)).toEqual([
      0, 0,
    ]);
    expect(result.strategies.map((s) => s.policyEligibleJobs)).toEqual([0, 0]);
  });
  it("requires policy evidence and a complete identity baseline for net-new counts", () => {
    const allowed = {
      ...row,
      policyStatus: "reviewed-allowed" as const,
      policyEvidenceUrl: "https://example.com/feed-policy",
    };
    expect(
      summarizeAcquisition([allowed], [], false).strategies[0]
        .verifiedNetNewJobs,
    ).toBeNull();
    expect(
      summarizeAcquisition([allowed], [row.applicationUrl], true).strategies[0]
        .verifiedNetNewJobs,
    ).toBe(0);
    expect(
      summarizeAcquisition([allowed], [], true).strategies[0]
        .verifiedNetNewJobs,
    ).toBe(1);
    expect(
      summarizeAcquisition(
        [{ ...allowed, policyEvidenceUrl: undefined }],
        [],
        true,
      ).strategies[0].policyEligibleJobs,
    ).toBe(0);
  });
  it("preserves job-identifying query parameters", () => {
    expect(
      summarizeAcquisition(
        [row, { ...row, applicationUrl: row.applicationUrl + "?job=2" }],
        [],
        true,
      ).uniqueObservedJobs,
    ).toBe(2);
  });
  it("keeps source failure distinct from missing jobs and seven-day survival", () => {
    const result = compareSourceObservation(
      { observedAt: row.observedAt, ids: ["1", "2"] },
      { observedAt: "2026-11-12T00:00:00Z", ids: ["1"], status: "partial" },
    );
    expect(result.missingFromCompleteInventory).toBeNull();
    expect(result.unobservedWithUnavailableInventory).toBe(1);
    expect(result.sevenDayLiveFraction).toBeNull();
    expect(result.provenClosed).toBeNull();
  });
  it("only computes seven-day persistence after the actual interval", () => {
    const first = { observedAt: row.observedAt, ids: ["1", "2"] };
    expect(
      compareSourceObservation(first, {
        observedAt: "2026-11-04T01:00:00Z",
        ids: ["1"],
        status: "complete",
      }).sevenDayLiveFraction,
    ).toBeNull();
    expect(
      compareSourceObservation(first, {
        observedAt: "2026-11-11T00:00:00Z",
        ids: ["1"],
        status: "complete",
      }).sevenDayLiveFraction,
    ).toBe(0.5);
  });
});
