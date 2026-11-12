import "@/test/pinJobsSnapshotClock";

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { getBuffaloNowProjection } from "./buffaloNow";
import {
  retiredJobRedirectInputs,
  retiredPostings,
} from "./retiredJobRedirectInputs";

import { JobHistorySchema } from "@/changes/jobHistory";
import { getKnownJobSlugs } from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

const history = JobHistorySchema.parse(
  JSON.parse(
    readFileSync(resolve(__dirname, "../data/job-history.json"), "utf8"),
  ),
);

describe("retired job redirect inputs", () => {
  it("reads one posting per history record, dated by its last listing", () => {
    const postings = retiredPostings(history);
    const records = Object.values(history.jobs);
    expect(postings).toHaveLength(records.length);
    expect(postings[0]?.lastListedAt).toBe(
      records[0]?.intervals.at(-1)?.listedAt,
    );
  });

  it("points roles only at indexable role pages and lists hub slugs", () => {
    const readAt = PUBLISHED_JOBS_SNAPSHOT.generatedAt;
    const inputs = retiredJobRedirectInputs({
      history,
      jobs: getBuffaloNowProjection(readAt.slice(0, 10), readAt).data.jobs,
      liveSlugs: getKnownJobSlugs(readAt),
      snapshotGeneratedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    });
    expect(inputs.snapshotGeneratedAt).toBe(
      PUBLISHED_JOBS_SNAPSHOT.generatedAt,
    );
    expect(inputs.rolePaths.size).toBeGreaterThan(0);
    for (const path of inputs.rolePaths.values()) {
      expect(path).toMatch(/^\/jobs\/role\/[a-z0-9-]+$/u);
    }
    expect(inputs.employerSlugs.length).toBeGreaterThan(0);
    expect(inputs.sectorSlugs.length).toBeGreaterThan(0);
  });
});
