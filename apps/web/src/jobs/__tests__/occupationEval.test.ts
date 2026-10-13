import { describe, expect, it } from "vitest";

import { loadOccupationCases, runOccupationEval } from "../occupationEval";

describe("O*NET occupation eval", () => {
  it("covers thirty labeled postings, tech and not", () => {
    const cases = loadOccupationCases();
    expect(cases.length).toBeGreaterThanOrEqual(30);
    expect(
      cases.filter((c) => c.expected.some((code) => code.startsWith("15-12")))
        .length,
    ).toBeGreaterThanOrEqual(10);
  });

  it("replays the recorded Jev picks above the reviewed floors", async () => {
    const result = await runOccupationEval();

    expect(result.total).toBe(32);
    expect(result.stats.calls).toBe(0);
    // Floors from the recorded live run (2026-09-29); raise them, never lower.
    expect(result.proposalRecall).toBe(1);
    expect(result.rawAccuracy).toBeGreaterThanOrEqual(0.85);
    expect(result.accepted).toBeGreaterThanOrEqual(23);
    expect(result.acceptedPrecision).toBeGreaterThanOrEqual(0.95);
    expect(result.tech.falsePositives).toBe(0);
  });

  it("fails loudly when a recording is missing", async () => {
    const [first] = loadOccupationCases();
    await expect(
      runOccupationEval({
        cases: [{ ...first!, description: "Changed description" }],
      }),
    ).rejects.toThrow(/No Jev recording/);
  });
});
