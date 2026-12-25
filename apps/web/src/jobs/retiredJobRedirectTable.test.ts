// @vitest-environment node
import { describe, expect, it } from "vitest";

import { getKnownJobSlugs } from "./publicIndex";
import { readPublishedJobs } from "./publicRead";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";
import { buildRetiredJobRedirectTable } from "./retiredJobRedirects";
import { retiredJobRedirectTable } from "./retiredJobRedirectTable";

import { JobHistorySchema } from "@/jobs/history/jobHistory";
import { readBundledSnapshot } from "@/data/bundledSnapshots";
import { retiredJobRedirectInputs } from "@/queries/retiredJobRedirectInputs";

import { BUNDLED_JOBS } from "@/test/publishedReads";

describe("the committed redirect table", () => {
  it("is what `pnpm jobs:redirects` builds from the bundled snapshot", async () => {
    // The table is built at the snapshot's own time, so it depends only on
    // the data and a local build never rewrites it. Unit tests read the
    // fixtures in src/test/snapshots; after editing them, rerun this test
    // with `-u` to rebuild the fixture table.
    const at = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    const built = buildRetiredJobRedirectTable(
      retiredJobRedirectInputs({
        history: readBundledSnapshot("jobHistory", JobHistorySchema),
        jobs: readPublishedJobs(at, BUNDLED_JOBS).jobs,
        liveSlugs: getKnownJobSlugs(at, BUNDLED_JOBS),
        snapshotGeneratedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      }),
    );
    await expect(`${JSON.stringify(built, null, 2)}\n`).toMatchFileSnapshot(
      "../test/snapshots/job-redirects.json",
    );
    expect(built).toEqual(retiredJobRedirectTable());
  });
});
