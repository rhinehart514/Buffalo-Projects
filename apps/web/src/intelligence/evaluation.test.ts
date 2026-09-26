import { describe, expect, it } from "vitest";

import { discover } from "./discover";
import { evaluateDiscovery } from "./evaluation";
import { fixtureInput, fixtureReader, fixtureTime } from "./tests/fixtures";

describe("evaluation integrity", () => {
  it("does not turn heuristic ranks into calibration probabilities", async () => {
    const result = await discover(fixtureInput, {
      reader: fixtureReader(),
      now: () => fixtureTime,
    });
    const labels = result.matches.map((match) => ({
      queryId: "fixture",
      recordId: match.record.id,
      relevant: true,
    }));
    const metrics = evaluateDiscovery("fixture", result, labels);
    expect(metrics.precisionAtK).toBe(1);
    expect(metrics.brierScore).toBeNull();
    expect(metrics.probabilityLabelCount).toBe(0);
  });
  it("does not treat unlabeled results as negative ground truth", async () => {
    const result = await discover(fixtureInput, {
      reader: fixtureReader(),
      now: () => fixtureTime,
    });
    const metrics = evaluateDiscovery("fixture", result, []);
    expect(metrics.precisionAtK).toBeNull();
    expect(metrics.hasUnlabeledResults).toBe(true);
  });
  it("computes probabilities only against explicit labels and discloses selection bias", async () => {
    const result = await discover(fixtureInput, {
      reader: fixtureReader(),
      now: () => fixtureTime,
    });
    const match = result.matches[0]!;
    match.judgment.relevance = 0.8;
    const metrics = evaluateDiscovery(
      "fixture",
      result,
      [{ queryId: "fixture", recordId: match.record.id, relevant: true }],
      1,
    );
    expect(metrics.brierScore).toBeCloseTo(0.04);
    expect(metrics.probabilityEvaluationScope).toContain("selection-biased");
  });
});
