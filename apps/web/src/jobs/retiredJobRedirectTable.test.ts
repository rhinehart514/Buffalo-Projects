// @vitest-environment node
import { describe, expect, it } from "vitest";

import { getKnownJobSlugs } from "./publicIndex";
import { readPublishedJobs } from "./publicRead";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";
import { buildRetiredJobRedirectTable } from "./retiredJobRedirects";
import { retiredJobRedirectTable } from "./retiredJobRedirectTable";

import { JobHistorySchema } from "@/changes/jobHistory";
import historyJson from "@/data/job-history.json";
import { retiredJobRedirectInputs } from "@/queries/retiredJobRedirectInputs";

describe("the committed redirect table", () => {
  it("is what `pnpm jobs:redirects` builds from the bundled snapshot", () => {
    // The table is built at the snapshot's own time, so it depends only on
    // the data and a local build never rewrites it. If this fails, run
    // `pnpm --filter @buffalo/web jobs:redirects` and commit the result.
    const at = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
    const built = buildRetiredJobRedirectTable(
      retiredJobRedirectInputs({
        history: JobHistorySchema.parse(historyJson),
        jobs: readPublishedJobs(at).jobs,
        liveSlugs: getKnownJobSlugs(at),
        snapshotGeneratedAt: PUBLISHED_JOBS_SNAPSHOT.generatedAt,
      }),
    );
    expect(built).toEqual(retiredJobRedirectTable());
  });
});
