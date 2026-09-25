import { describe, expect, it } from "vitest";

import {
  loadJobFactsFixtures,
  runJobFactsEval,
  scoreJobFacts,
} from "../factsEval";

/**
 * Replays the recorded model answers in __fixtures__/job-facts through the
 * real verification code. The recordings are synthetic until someone runs
 * `pnpm jobs:eval --live` (see the README there).
 */
describe("job facts eval", () => {
  it("has at least eight real postings with verified expectations", () => {
    const fixtures = loadJobFactsFixtures();
    expect(fixtures.length).toBeGreaterThanOrEqual(8);
    expect(new Set(fixtures.map((fixture) => fixture.sourceId)).size).toBe(6);
  });

  it("scores verified output above the model taken at its word", async () => {
    const { verified, unverified, results } = await runJobFactsEval();

    // Floors, not targets: raise them when a live recording beats them.
    expect(verified.overall.precision).toBeGreaterThanOrEqual(0.94);
    expect(verified.overall.recall).toBeGreaterThanOrEqual(0.9);
    expect(verified.overall.precision).toBeGreaterThan(
      unverified.overall.precision,
    );
    // Verification must not throw away correct claims.
    expect(verified.overall.truePositives).toBe(
      unverified.overall.truePositives,
    );
    expect(verified.fields.pay.precision).toBe(1);
    expect(verified.fields.degree.precision).toBe(1);
    expect(verified.fields.experience.precision).toBe(1);

    const rejected = Object.fromEntries(
      results.map((result) => [result.fixture.id, result.rejected]),
    );
    expect(rejected).toMatchObject({
      "rich-forklift-operator": ["pay: pay of 5.9 per year is implausible"],
      "independent-health-patient-care-specialist": [
        "pay: pay quote does not contain 25.5",
      ],
      "nypa-security-guard": [
        "experience: experience quote does not contain 3",
      ],
      "rich-general-laborer": [
        "degree: degree marked not required but its quote does not say so",
      ],
      "nypa-journeyperson-pipefitter": ["degree: quote is not in the posting"],
      "roswell-patient-care-technician": [
        "workMode: work mode remote is not named in its quote",
      ],
      "ub-residential-cleaner": [
        "degree: quote is not in the posting",
        "workMode: work mode onsite is not named in its quote",
      ],
      "rich-logistics-analyst": ["skill SQL: not named in its quote"],
    });
  });

  it("documents the misreads a quote check cannot catch", async () => {
    const { results } = await runJobFactsEval();
    const byId = new Map(results.map((result) => [result.fixture.id, result]));

    // "hybrid and multi-cloud environments" names the word, not a work mode.
    expect(byId.get("nypa-cloud-automation-engineer")?.verified.workMode).toBe(
      "hybrid",
    );
    // A broadcast director directs newscasts; the title is not a rank.
    expect(byId.get("tegna-broadcast-director")?.verified.seniority).toBe(
      "executive",
    );
  });

  it("scores single amounts as a range of one and skills as sets", () => {
    const none = {
      pay: null,
      degree: null,
      experience: null,
      workMode: null,
      seniority: null,
      skills: [],
    };
    const score = scoreJobFacts([
      {
        expected: {
          ...none,
          pay: { min: 19.38, max: null, period: "hour", currency: "USD" },
          skills: ["sap", "excel"],
        },
        predicted: {
          ...none,
          pay: { min: 19.38, max: 19.38, period: "hour", currency: "USD" },
          workMode: "remote",
          skills: ["sap", "sql"],
        },
      },
    ]);
    expect(score.fields.pay).toMatchObject({ precision: 1, recall: 1 });
    expect(score.fields.workMode).toMatchObject({ falsePositives: 1 });
    expect(score.fields.skills).toMatchObject({
      truePositives: 1,
      falsePositives: 1,
      falseNegatives: 1,
    });
  });
});
