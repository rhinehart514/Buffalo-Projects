import { describe, expect, it } from "vitest";

import { JOB_COLLECTORS } from "./collectorAdapters";
import { PUBLISHED_DECISIONS } from "./decisionGates";
import { jobEvalFailures } from "./evalFloors";
import { formatCompensation } from "./formatCompensation";
import { publicJobFixture } from "./__fixtures__/publicJobs";
import { runJobFactsEval, runStatementEval } from "./factsEval";
import { runClassificationEval } from "./classificationEval";
import { runOccupationEval } from "./occupationEval";

import { allowAllRobots } from "@/lib/http/robots";

describe("job publication boundaries", () => {
  it("replays recorded evaluations and rejects non-finite or low publication quality", async () => {
    const [facts, classes, occupations] = await Promise.all([
      runJobFactsEval(),
      runClassificationEval(),
      runOccupationEval(),
    ]);
    const statements = runStatementEval();
    expect(jobEvalFailures(facts, classes, occupations, statements)).toEqual(
      [],
    );
    // Every Jev decision is off exactly when it would fail the floor.
    const all = {
      descriptionPay: true,
      degree: true,
      workMode: true,
      seniority: true,
    };
    const failing = jobEvalFailures(
      facts,
      classes,
      occupations,
      statements,
      all,
    ).map((failure) =>
      failure.startsWith("holdout.pay.")
        ? "descriptionPay"
        : failure.split(".")[1],
    );
    expect(failing.sort()).toEqual(
      Object.entries(PUBLISHED_DECISIONS)
        .filter(([, published]) => !published)
        .map(([decision]) => decision)
        .sort(),
    );
    facts.all.fields.pay.precision = NaN;
    statements.holdout.fields.shifts.precision = 0.9;
    classes.fields.degree.acceptedPrecision = 0;
    occupations.tech.falsePositives = 1;
    expect(jobEvalFailures(facts, classes, occupations, statements)).toEqual([
      "facts.pay.precision: NaN below 0.95",
      "classifications.degree.acceptedPrecision: 0 below 0.95",
      "statements.holdout.shifts.precision: 0.9 below 0.95",
      "occupations.tech.falsePositives: 1",
    ]);
  });
  it("formats only employer compensation, retaining zero and missing pay as unlisted", () => {
    const base = publicJobFixture();
    const pay = (
      min: number | null,
      max: number | null,
      original: string | null = null,
    ) =>
      formatCompensation({
        ...base,
        compensation: { min, max, original, currency: "USD", period: "hour" },
      });
    expect(formatCompensation({ ...base, compensation: null })).toBe(
      "Not listed",
    );
    expect(pay(0, 0, "$0.00")).toBe("Not listed");
    expect(pay(20, 25, "$20-$25 hourly")).toBe("$20–$25 an hour");
    // Wording the amounts would lose stays the source's own.
    expect(pay(20, 25, "$20-$25 Substitute")).toBe("$20-$25 Substitute");
    expect(pay(20, 25)).toBe("$20–$25 an hour");
    expect(pay(27.89, 30.29)).toBe("$27.89–$30.29 an hour");
    expect(pay(20, null)).toBe("From $20 an hour");
    expect(pay(null, 25)).toBe("Up to $25 an hour");
    expect(pay(null, null)).toBe("Not listed");
  });
  it("keeps Pinpoint inventory limited to structured WNY locations", async () => {
    const locations = [
      { city: "Buffalo", province: "New York" },
      { city: "Buffalo", province: "Minnesota" },
      { city: "Albany", province: "New York" },
      null,
    ];
    const result = await JOB_COLLECTORS["pinpoint-postings-json"](
      { siteUrl: "https://example.pinpointhq.com", organization: "Example" },
      {
        robots: allowAllRobots,
        retries: 0,
        fetcher: async () =>
          new Response(
            JSON.stringify({
              data: locations.map((location, id) => ({
                id: String(id),
                title: "Cook",
                url: `https://example.pinpointhq.com/en/postings/${id}`,
                location,
              })),
            }),
          ),
      },
    );
    expect(result.status).toBe("complete");
    expect(result.jobs.map((job) => job.externalId)).toEqual(["0"]);
    expect(result.evidence.outOfScopeCount).toBe(3);
  });
});
