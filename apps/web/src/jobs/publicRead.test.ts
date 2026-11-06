import { describe, expect, it } from "vitest";

import { MAX_JOB_EVIDENCE_AGE_MS } from "./activeEvidence";
import { readPublishedJob, readPublishedJobs } from "./publicRead";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";
import { isPublicJobActive } from "./read";

const now = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find((candidate) =>
  isPublicJobActive(candidate, now),
)!;
const snapshot = { ...PUBLISHED_JOBS_SNAPSHOT, jobs: [job] };

function publishedId() {
  return job.id ?? `${job.sourceId}:${job.title}`;
}

describe("single published opening reads", () => {
  it("projects the same admitted record as the inventory read", () => {
    expect(readPublishedJob(publishedId(), now, snapshot)).toEqual(
      readPublishedJobs(now, snapshot).jobs[0],
    );
  });

  it("rechecks source age and posting deadlines at the supplied instant", () => {
    expect(
      readPublishedJob(
        publishedId(),
        new Date(Date.parse(job.checkedAt) + MAX_JOB_EVIDENCE_AGE_MS + 1),
        snapshot,
      ),
    ).toBeNull();
    expect(
      readPublishedJob(publishedId(), now, {
        ...snapshot,
        jobs: [{ ...job, deadline: "2000-01-01" }],
      }),
    ).toBeNull();
  });

  it("keeps the first admitted match when an inadmissible duplicate precedes it", () => {
    expect(
      readPublishedJob(publishedId(), now, {
        ...snapshot,
        jobs: [{ ...job, title: null }, job],
      }),
    ).toEqual(readPublishedJobs(now, snapshot).jobs[0]);
  });
});
