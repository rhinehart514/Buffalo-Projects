import { describe, expect, it } from "vitest";
import { compareSourceObservation } from "../acquisitionExperiment";

describe("acquisition experiment accounting", () => {
  it("keeps source failure distinct from missing jobs and seven-day survival", () => {
    const result = compareSourceObservation(
      { observedAt: "2026-11-04T00:00:00Z", ids: ["1", "2"] },
      { observedAt: "2026-11-12T00:00:00Z", ids: ["1"], status: "partial" },
    );
    expect(result.missingFromCompleteInventory).toBeNull();
    expect(result.unobservedWithUnavailableInventory).toBe(1);
    expect(result.sevenDayLiveFraction).toBeNull();
    expect(result.provenClosed).toBeNull();
  });
  it("only computes seven-day persistence after the actual interval", () => {
    const first = { observedAt: "2026-11-04T00:00:00Z", ids: ["1", "2"] };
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
