import { createHash } from "node:crypto";

import { describe, expect, it } from "vitest";

import { COVERAGE_LOG } from "./coverageLog";
import { AUTOMATED_COLLECTOR_CONFIGS } from "./collectorConfigs";

/** The sources read, and the log's length, when both last agreed. */
const LOGGED = {
  sources: 380,
  fingerprint: "b1ae6c224069",
  entries: 9,
};

describe("coverage log", () => {
  it("gets an entry whenever a source is added, removed or paused", () => {
    const sourceIds = AUTOMATED_COLLECTOR_CONFIGS.map(
      (config) => config.sourceId,
    ).sort();
    expect(
      {
        sources: sourceIds.length,
        fingerprint: createHash("sha256")
          .update(sourceIds.join("\n"))
          .digest("hex")
          .slice(0, 12),
        entries: COVERAGE_LOG.length,
      },
      "What the jobs board reads has changed. Add a COVERAGE_LOG entry to src/jobs/coverageLog.ts saying what a reader gains or loses, then update LOGGED in this test.",
    ).toEqual(LOGGED);
  });

  it("lists the newest change first", () => {
    const dates = COVERAGE_LOG.map((entry) => entry.date);
    expect(dates).toEqual([...dates].sort().reverse());
  });
});
