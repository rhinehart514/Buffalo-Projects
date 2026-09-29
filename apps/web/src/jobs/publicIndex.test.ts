import { describe, expect, it } from "vitest";

import { MAX_JOB_EVIDENCE_AGE_MS } from "./activeEvidence";
import {
  buildJobCollections,
  findPublicJob,
  findKnownJob,
  getPublicJobs,
  getPublicJobsEvidenceStatus,
  isPublicJobActive,
  isKnownPublicJob,
  isIndexableCollection,
  isIndexableJob,
  jobSlug,
  employerName,
  publicCityName,
} from "./publicIndex";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";
import type { PublishedJobsSnapshot } from "./publishedSnapshot";

const SNAPSHOT_READ_AT = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const SNAPSHOT_JOBS = getPublicJobs(SNAPSHOT_READ_AT);

describe("public jobs index", () => {
  it("publishes only jobs with current evidence through their deadline", () => {
    const sample = SNAPSHOT_JOBS.at(0);
    expect(sample).toBeDefined();
    if (!sample) {
      return;
    }

    const readAt = new Date(new Date(sample.checkedAt).getTime() + 60 * 60_000);
    const deadline = sample.checkedAt.slice(0, 10);
    const expiredDeadline = new Date(
      new Date(`${deadline}T00:00:00.000Z`).getTime() - 24 * 60 * 60_000,
    )
      .toISOString()
      .slice(0, 10);
    expect(
      isPublicJobActive({ ...sample, deadline: expiredDeadline }, readAt),
    ).toBe(false);
    expect(isPublicJobActive({ ...sample, freshness: "stale" }, readAt)).toBe(
      false,
    );
    expect(isPublicJobActive({ ...sample, deadline }, readAt)).toBe(true);
    // The deadline fact is what structured data publishes as validThrough.
    expect(
      isPublicJobActive(
        {
          ...sample,
          deadline: null,
          facts: {
            ...sample.facts,
            deadline: {
              value: expiredDeadline,
              quote: "Applications close the day before.",
              origin: "description",
            },
          },
        },
        readAt,
      ),
    ).toBe(false);
    expect(
      isPublicJobActive(
        {
          ...sample,
          checkedAt: new Date(
            readAt.getTime() - MAX_JOB_EVIDENCE_AGE_MS - 1,
          ).toISOString(),
        },
        readAt,
      ),
    ).toBe(false);
  });

  it("keeps a known slug resolvable while its expired evidence is withheld", () => {
    const sample = SNAPSHOT_JOBS.at(0);
    expect(sample).toBeDefined();
    if (!sample) {
      return;
    }
    const slug = jobSlug(sample);
    const expiredAt = new Date(
      new Date(sample.checkedAt).getTime() + MAX_JOB_EVIDENCE_AGE_MS + 1,
    );
    const fixture: PublishedJobsSnapshot = {
      schemaVersion: 1,
      generatedAt: expiredAt.toISOString(),
      jobs: [sample],
      coverage: {
        activePostingCount: 1,
        sourceReportedPostingCount: 0,
        checkedPostingCount: 1,
        retainedPostingCount: 0,
        sourceCount: 1,
        healthySourceCount: 1,
        retainedSourceCount: 0,
        failedSourceCount: 0,
      },
      sourceRuns: [
        {
          sourceId: sample.sourceId,
          organization:
            sample.source.organization ?? sample.employer ?? "Source",
          collector: "fixture",
          status: "healthy",
          attemptedAt: sample.checkedAt,
          lastSuccessfulAt: sample.checkedAt,
          observed: 1,
          published: 1,
          previous: 1,
          reason: null,
        },
      ],
    };

    expect(findKnownJob(slug)).toEqual(sample);
    expect(findPublicJob(slug, expiredAt)).toBeNull();
    expect(getPublicJobsEvidenceStatus(expiredAt, fixture)).toMatchObject({
      checkedAt: sample.checkedAt,
      status: "expired",
      currentPostingCount: 0,
      expiredPostingCount: 1,
      staleSourceCount: 1,
    });
  });

  it("does not admit an out-of-region raw record as a known route", () => {
    const sample = SNAPSHOT_JOBS.at(0);
    expect(sample).toBeDefined();
    if (!sample) {
      return;
    }

    expect(
      isKnownPublicJob(
        {
          ...sample,
          sourceId: "43north-jobs-fixture",
          location: {
            ...sample.location,
            original: "Austin, TX",
            display: "Austin, TX",
            city: "Austin",
            region: "TX",
          },
        },
        SNAPSHOT_READ_AT,
      ),
    ).toBe(false);
  });

  it("gives every publishable current opening one stable unique route", () => {
    const slugs = SNAPSHOT_JOBS.map(jobSlug);

    expect(SNAPSHOT_JOBS.length).toBeGreaterThan(0);
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(
      slugs.every((slug) => findPublicJob(slug, SNAPSHOT_READ_AT) !== null),
    ).toBe(true);
  });

  it("builds observed employer, city, and sector collections", () => {
    const employerCollections = buildJobCollections(
      SNAPSHOT_JOBS,
      employerName,
    );
    const cityCollections = buildJobCollections(SNAPSHOT_JOBS, publicCityName);
    const sectorCollections = buildJobCollections(
      SNAPSHOT_JOBS,
      (job) => job.sector,
    );
    expect(employerCollections.length).toBeGreaterThan(0);
    expect(cityCollections.length).toBeGreaterThan(0);
    expect(sectorCollections.length).toBeGreaterThan(0);
    expect(
      [...employerCollections, ...cityCollections, ...sectorCollections].every(
        (collection) => collection.jobs.length > 0,
      ),
    ).toBe(true);
  });

  it("submits only fact-rich jobs and substantive collections for indexing", () => {
    const indexableJobs = SNAPSHOT_JOBS.filter(isIndexableJob);
    const employerCollections = buildJobCollections(
      SNAPSHOT_JOBS,
      employerName,
    );
    const cityCollections = buildJobCollections(SNAPSHOT_JOBS, publicCityName);
    const sectorCollections = buildJobCollections(
      SNAPSHOT_JOBS,
      (job) => job.sector,
    );
    const indexableCollections = [
      ...employerCollections,
      ...cityCollections,
      ...sectorCollections,
    ].filter(isIndexableCollection);

    expect(indexableJobs.length).toBeGreaterThan(0);
    expect(indexableJobs.every(isIndexableJob)).toBe(true);
    expect(indexableCollections.every(isIndexableCollection)).toBe(true);
    expect(indexableCollections.length).toBeGreaterThan(0);
  });
});
