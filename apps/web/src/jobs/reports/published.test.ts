import { describe, expect, it } from "vitest";

import { findReportedJob } from "./published";

import { employerName, getKnownJobSlugs, jobSlug } from "@/jobs/publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

describe("findReportedJob", () => {
  it("resolves employer and source from the published snapshot", () => {
    const [slug] = getKnownJobSlugs();
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) => jobSlug(candidate) === slug,
    );
    expect(slug).toBeTruthy();
    expect(job).toBeTruthy();
    expect(findReportedJob(slug ?? "")).toEqual({
      recordId: job?.id ?? null,
      employer: job ? employerName(job) : "",
      sourceId: job?.sourceId,
      sourceOrganization: job?.source.organization ?? null,
    });
  });

  it("returns null for a slug that is not published", () => {
    expect(findReportedJob("not-a-real-listing")).toBeNull();
  });
});
