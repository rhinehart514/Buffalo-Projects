import { describe, expect, it } from "vitest";

import {
  calibration,
  classesFromFacts,
  loadClassificationCases,
  runClassificationEval,
} from "../classificationEval";

describe("Jev classification eval", () => {
  it("covers the golden set plus at least thirty labeled postings", () => {
    const cases = loadClassificationCases();
    expect(cases.filter((c) => c.set === "golden")).toHaveLength(10);
    expect(
      cases.filter((c) => c.set === "labeled").length,
    ).toBeGreaterThanOrEqual(30);
  });

  it("maps golden facts onto classification labels", () => {
    expect(
      classesFromFacts({
        pay: null,
        degree: { requirement: "required", level: "high_school" },
        experience: null,
        workMode: null,
        seniority: "senior",
        skills: [],
      }),
    ).toEqual({
      degree: "not_required",
      workMode: "unstated",
      seniority: "senior",
    });
  });

  it("replays the recorded Jev answers above the reviewed floors", async () => {
    const result = await runClassificationEval();

    expect(result.results).toHaveLength(41);
    expect(result.stats.calls).toBe(0);
    // Floors from the recorded live run (2026-09-25); raise them, never lower.
    expect(result.fields.degree.publishedAccuracy).toBeGreaterThanOrEqual(0.9);
    expect(result.fields.degree.acceptedPrecision).toBeGreaterThanOrEqual(0.95);
    expect(result.fields.workMode.publishedAccuracy).toBeGreaterThanOrEqual(
      0.95,
    );
    expect(result.fields.workMode.acceptedPrecision).toBeGreaterThanOrEqual(
      0.9,
    );
    expect(result.fields.seniority.publishedAccuracy).toBeGreaterThanOrEqual(
      0.9,
    );
    expect(result.fields.seniority.acceptedPrecision).toBeGreaterThanOrEqual(
      0.9,
    );
    expect(result.calibration.reduce((n, b) => n + b.count, 0)).toBe(123);
  });

  it("fails loudly when a recording is missing", async () => {
    const [first] = loadClassificationCases();
    await expect(
      runClassificationEval({
        cases: [
          { ...first!, input: { ...first!.input, title: "Changed title" } },
        ],
      }),
    ).rejects.toThrow(/No Jev recording/);
  });

  it("buckets decisions by confidence", () => {
    const buckets = calibration([
      { expected: "a", choice: "a", confidence: 0.99, published: "a" },
      { expected: "a", choice: "b", confidence: 0.97, published: "b" },
      { expected: "a", choice: "b", confidence: 0.3, published: "unstated" },
      { expected: "a", choice: "a", confidence: 1, published: "a" },
    ]);
    expect(buckets.at(-1)).toMatchObject({ count: 3, correct: 2 });
    expect(buckets[0]).toMatchObject({ count: 1, correct: 0, accuracy: 0 });
  });
});
