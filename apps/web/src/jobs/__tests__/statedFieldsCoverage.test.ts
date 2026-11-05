import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import { NO_CLASSIFICATIONS, publishedJob } from "../facts";
import { normalizeJobPosting } from "../normalize";
import type { PublishedJob } from "../schema";
import { statedFieldsCoverage } from "../statedFieldsCoverage";

function job(externalId: string, title: string): PublishedJob {
  return publishedJob(
    normalizeJobPosting({ sourceId: "kaleida", externalId, title }),
    "2026-10-26T00:00:00.000Z",
    "checked-at-source",
  );
}

describe("statedFieldsCoverage", () => {
  it("counts unknowns per source before and after the statement readers", () => {
    const stated = job("1", "Patient Account Representative");
    const classified: PublishedJob = {
      ...job("2", "Coder"),
      classified: {
        ...NO_CLASSIFICATIONS,
        workMode: { value: "hybrid", confidence: 0.97 },
      },
    };
    const silent = job("3", "Nurse");
    const descriptions = new Map([
      [stated.id!, "Work Type: Full-Time\nWork Arrangement: Onsite"],
      [classified.id!, "Work Arrangement: Onsite"],
      [silent.id!, "Provides care."],
    ]);

    expect(
      statedFieldsCoverage([stated, classified, silent], descriptions),
    ).toEqual([
      {
        sourceId: "kaleida",
        jobs: 3,
        withDescription: 3,
        workModeUnknownBefore: 2,
        workModeUnknownAfter: 1,
        workModeStatedBefore: 0,
        workModeStatedAfter: 2,
        workModeOverridesClassification: 1,
        employmentTypeUnknownBefore: 3,
        employmentTypeUnknownAfter: 2,
      },
    ]);
  });
});
