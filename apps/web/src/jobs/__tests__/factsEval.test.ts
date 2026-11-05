import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { JOB_FACT_RULES } from "../decisionGates";
import {
  assignSplits,
  loadJobFactsFixtures,
  runJobFactsEval,
  scorePredictions,
  tuneRules,
} from "../factsEval";

/**
 * Replays Jev's recorded answers in __fixtures__/job-facts through the real
 * candidate generators and selection rules. `pnpm jobs:eval --live`
 * re-records them (see the README there).
 */
describe("job facts eval", () => {
  it("has fifty hand-labeled postings from at least ten sources", () => {
    const fixtures = loadJobFactsFixtures();
    expect(fixtures.length).toBeGreaterThanOrEqual(50);
    expect(
      new Set(fixtures.map((fixture) => fixture.sourceId)).size,
    ).toBeGreaterThanOrEqual(10);
    expect(fixtures.filter((fixture) => fixture.classes)).toHaveLength(10);
  });

  it("splits every rare field across both halves", () => {
    const fixtures = loadJobFactsFixtures();
    const splits = assignSplits(fixtures);
    const withDeadline = fixtures.filter((f) => f.expected.deadline !== null);
    expect(new Set(withDeadline.map((f) => splits.get(f.id)))).toEqual(
      new Set(["tune", "holdout"]),
    );
  });

  it("replays the recordings above the reviewed floors", async () => {
    const { all, holdout, stats } = await runJobFactsEval();
    expect(stats.calls).toBe(0);

    // Floors, not targets: raise them when a live recording beats them.
    expect(all.fields.pay.precision).toBeGreaterThanOrEqual(0.95);
    expect(all.fields.pay.recall).toBeGreaterThanOrEqual(0.95);
    expect(all.fields.experience.precision).toBeGreaterThanOrEqual(0.95);
    expect(all.fields.experience.recall).toBeGreaterThanOrEqual(0.95);
    expect(all.fields.deadline.precision).toBe(1);
    expect(all.fields.skills.precision).toBeGreaterThanOrEqual(0.95);
    expect(all.fields.skills.recall).toBeGreaterThanOrEqual(0.95);
    expect(all.skillRequirementAccuracy).toBeGreaterThanOrEqual(0.9);
    expect(holdout.fields.pay.precision).toBeGreaterThanOrEqual(0.9);
  });

  it("uses the rules tuning picks from the tune half", async () => {
    const { results } = await runJobFactsEval();
    expect(tuneRules(results.filter((r) => r.split === "tune"))).toEqual(
      JOB_FACT_RULES,
    );
  });

  it("puts the true pay first when several ranges depend on location", async () => {
    const { results } = await runJobFactsEval();
    const byLocation = results.filter(
      (result) =>
        result.fixture.sourceId.startsWith("new-york-power-authority") &&
        result.scores.pay.length > 1 &&
        result.fixture.location !== "Lewiston, NY, US, 14092",
    );
    expect(byLocation.length).toBeGreaterThanOrEqual(4);
    for (const result of byLocation) {
      expect(result.predicted.pay).toEqual(result.fixture.expected.pay);
    }
  });

  it("scores single amounts as a range of one and skills as sets", () => {
    const pay = {
      min: 29.56,
      max: null,
      period: "hour" as const,
      currency: "USD",
    };
    const score = scorePredictions([
      {
        expected: {
          pay: { ...pay, max: 29.56 },
          experience: null,
          deadline: "2026-10-01",
          skills: [
            { value: "python", requirement: "required" },
            { value: "sql", requirement: "preferred" },
          ],
        },
        predicted: {
          pay,
          experience: { minYears: 2, maxYears: null },
          deadline: "2026-10-01",
          skills: [
            { value: "python", requirement: "preferred" },
            { value: "excel", requirement: "required" },
          ],
        },
      },
    ]);
    expect(score.fields.pay).toMatchObject({ truePositives: 1 });
    expect(score.fields.experience).toMatchObject({ falsePositives: 1 });
    expect(score.fields.deadline).toMatchObject({ truePositives: 1 });
    expect(score.fields.skills).toMatchObject({
      truePositives: 1,
      falsePositives: 1,
      falseNegatives: 1,
    });
    expect(score.skillRequirementAccuracy).toBe(0);
  });
});
