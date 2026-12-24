import { describe, expect, it } from "vitest";

import { findReportedJob } from "./published";

import { getKnownJobSlugs } from "@/jobs/publicIndex";
import { employerName, jobSlug } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { BUNDLED_JOBS } from "@/test/publishedReads";

describe("findReportedJob", () => {
  it("resolves employer and source from the published snapshot", () => {
    const [slug] = getKnownJobSlugs(new Date(), BUNDLED_JOBS);
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) => jobSlug(candidate) === slug,
    );
    expect(slug).toBeTruthy();
    expect(job).toBeTruthy();
    expect(findReportedJob(slug ?? "", new Date(), BUNDLED_JOBS)).toEqual({
      slug,
      recordId: job?.id ?? null,
      employer: job ? employerName(job) : "",
      sourceId: job?.sourceId,
      sourceOrganization: job?.source.organization ?? null,
    });
  });

  it("resolves the record id that the API and MCP return to the same job", () => {
    const [slug] = getKnownJobSlugs(new Date(), BUNDLED_JOBS);
    const job = PUBLISHED_JOBS_SNAPSHOT.jobs.find(
      (candidate) => jobSlug(candidate) === slug,
    );
    expect(job?.id).toBeTruthy();
    expect(findReportedJob(job?.id ?? "", new Date(), BUNDLED_JOBS)).toEqual(
      findReportedJob(slug ?? "", new Date(), BUNDLED_JOBS),
    );
  });

  it("returns null for a slug that is not published", () => {
    expect(
      findReportedJob("not-a-real-listing", new Date(), BUNDLED_JOBS),
    ).toBeNull();
  });
});
