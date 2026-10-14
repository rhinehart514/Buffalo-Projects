import { describe, expect, it } from "vitest";

import { EMPLOYER_OPT_OUTS, isEmployerOptedOut } from "./employerOptOuts";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";

describe("employer opt-outs", () => {
  it("matches the canonical employer, not the display name", () => {
    expect(isEmployerOptedOut({ canonicalEmployer: "floe" })).toBe(true);
    expect(isEmployerOptedOut({ canonicalEmployer: "flow" })).toBe(false);
    expect(isEmployerOptedOut({ canonicalEmployer: null })).toBe(false);
  });

  it("keeps every opted-out employer off the published snapshot", () => {
    const optedOut = new Set(
      EMPLOYER_OPT_OUTS.map((optOut) => optOut.canonicalEmployer),
    );
    expect(
      PUBLISHED_JOBS_SNAPSHOT.jobs.filter((job) =>
        optedOut.has(job.canonicalEmployer ?? ""),
      ),
    ).toEqual([]);
  });
});
