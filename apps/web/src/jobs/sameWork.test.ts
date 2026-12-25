import { describe, expect, it } from "vitest";

import { jobOccupation } from "./facts";
import { employerName } from "./publicPresentation";
import { getPublicJobs } from "./read";
import { sameWorkElsewhere } from "./sameWork";

import { BUNDLED_JOBS } from "@/test/publishedReads";

describe("sameWorkElsewhere", () => {
  const jobs = getPublicJobs(new Date(BUNDLED_JOBS.generatedAt), BUNDLED_JOBS);

  it("lists the same occupation at other employers, one each", () => {
    const answered = jobs.filter((job) => sameWorkElsewhere(job, jobs).length);
    expect(answered.length).toBeGreaterThan(0);
    for (const job of answered.slice(0, 20)) {
      const rows = sameWorkElsewhere(job, jobs);
      const employers = rows.map(employerName);
      expect(rows.length).toBeLessThanOrEqual(5);
      expect(new Set(employers).size).toBe(rows.length);
      expect(employers).not.toContain(employerName(job));
      for (const row of rows) {
        expect(jobOccupation(row)?.code).toBe(jobOccupation(job)?.code);
      }
    }
  });

  it("says nothing for a posting without an occupation", () => {
    const uncoded = jobs.find((job) => !jobOccupation(job))!;
    expect(sameWorkElsewhere(uncoded, jobs)).toEqual([]);
  });
});
