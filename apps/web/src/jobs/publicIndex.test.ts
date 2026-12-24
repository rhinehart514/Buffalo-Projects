import { describe, expect, it } from "vitest";

import { publicJobFixture } from "./__fixtures__/publicJobs";
import { MAX_JOB_EVIDENCE_AGE_MS } from "./activeEvidence";
import { jobScope } from "./jobScope";
import { findPublicJob, findKnownJob } from "./publicIndex";
import {
  buildJobCollections,
  isIndexableCollection,
  isIndexableJob,
  jobSlug,
  employerName,
  publicCityName,
  publicLocationName,
  REMOTE_US_LABEL,
} from "./publicPresentation";
import {
  getPublicJobs,
  getPublicJobsEvidenceStatus,
  isPublicJobActive,
  isKnownPublicJob,
} from "./read";
import type { PublishedJob } from "./publishedSnapshot";
import { PUBLISHED_JOBS_SNAPSHOT } from "./publishedSnapshot";
import type { PublishedJobsSnapshot } from "./publishedSnapshot";

import { BUNDLED_JOBS } from "@/test/publishedReads";

const SNAPSHOT_READ_AT = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const SNAPSHOT_JOBS = getPublicJobs(SNAPSHOT_READ_AT, BUNDLED_JOBS);
// Location tests override the place, so start from an on-site posting: a
// US-remote one is admitted and never gets a town, whatever place it names,
// and which job comes first changes with every refresh.
const ON_SITE_SAMPLE = SNAPSHOT_JOBS.find(
  (job) => jobScope(job) !== "remote-us",
);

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

    expect(findKnownJob(slug, new Date(), BUNDLED_JOBS)).toEqual(sample);
    expect(findPublicJob(slug, expiredAt, BUNDLED_JOBS)).toBeNull();
    expect(getPublicJobsEvidenceStatus(expiredAt, fixture)).toMatchObject({
      checkedAt: sample.checkedAt,
      status: "expired",
      currentPostingCount: 0,
      expiredPostingCount: 1,
      staleSourceCount: 1,
    });
  });

  it("does not admit an out-of-region raw record as a known route", () => {
    const sample = ON_SITE_SAMPLE;
    expect(sample).toBeDefined();
    if (!sample) {
      return;
    }

    expect(
      isKnownPublicJob(
        {
          ...sample,
          sourceId: "43north-jobs-43north-org-jobs",
          // Pinned: a sample the source marks remote would read as Remote (US).
          workMode: "onsite",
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

  it("lists a US-remote opening at a WNY company as Remote (US), outside every town", () => {
    const sample = SNAPSHOT_JOBS.at(0);
    if (!sample) {
      throw new Error("Expected a current snapshot job");
    }
    const remote: PublishedJob = {
      ...sample,
      sourceId: "43north-jobs-43north-org-jobs",
      workMode: "remote",
      location: {
        ...sample.location,
        original: "United States - Remote",
        display: "United States - Remote",
        city: null,
        region: null,
        country: "US",
      },
    };

    expect(isKnownPublicJob(remote, SNAPSHOT_READ_AT)).toBe(true);
    expect(publicLocationName(remote)).toBe(REMOTE_US_LABEL);
    expect(publicCityName(remote)).toBeNull();
    expect(
      isKnownPublicJob(
        {
          ...remote,
          location: {
            ...remote.location,
            original: "Pakistan - Remote",
            display: "Pakistan - Remote",
            country: "PK",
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
      slugs.every(
        (slug) => findPublicJob(slug, SNAPSHOT_READ_AT, BUNDLED_JOBS) !== null,
      ),
    ).toBe(true);
  });

  it("names a location page for any WNY town, never junk or out-of-region places", () => {
    const sample = ON_SITE_SAMPLE;
    if (!sample) {
      throw new Error("Expected a current snapshot job");
    }
    const at = (
      city: string | null,
      region: string | null,
      country: string | null = "US",
    ): PublishedJob => ({
      ...sample,
      location: { ...sample.location, city, region, country },
    });

    // Towns outside the old fixed list, in their canonical spelling.
    expect(publicCityName(at("Lockport", "NY"))).toBe("Lockport");
    expect(publicCityName(at("HAMBURG", "New York"))).toBe("Hamburg");
    expect(publicCityName(at("Batavia", "NY", "USA"))).toBe("Batavia");
    expect(publicCityName(at("LeRoy", "NY"))).toBe("Le Roy");
    // Remote, state-only, NYC, other states, and other countries.
    expect(publicCityName(at("Remote", "NY"))).toBeNull();
    expect(publicCityName(at("New York", "NY"))).toBeNull();
    expect(publicCityName(at(null, "NY"))).toBeNull();
    expect(publicCityName(at("Rochester", "NY"))).toBeNull();
    expect(publicCityName(at("Palo Alto", "CA"))).toBeNull();
    expect(publicCityName(at("Lancaster", "PA"))).toBeNull();
    expect(publicCityName(at("Buffalo", "NY", "CA"))).toBeNull();
    // Without a state, only towns admission already reads as WNY count;
    // Charlotte, North Carolina and Medina, Ohio stay out.
    expect(publicCityName(at("Buffalo", null, null))).toBe("Buffalo");
    expect(publicCityName(at("Williamsville", "HQ"))).toBe("Williamsville");
    expect(publicCityName(at("Charlotte", null))).toBeNull();
    expect(publicCityName(at("Medina", null))).toBeNull();
  });

  it("keeps the slugs of location pages already in search", () => {
    const legacy = {
      Alden: "alden",
      Amherst: "amherst",
      Blasdell: "blasdell",
      Buffalo: "buffalo",
      Cheektowaga: "cheektowaga",
      "East Aurora": "east-aurora",
      Fredonia: "fredonia",
      Getzville: "getzville",
      "Grand Island": "grand-island",
      Lewiston: "lewiston",
      "Niagara Falls": "niagara-falls",
      "North Tonawanda": "north-tonawanda",
      "Orchard Park": "orchard-park",
      Sanborn: "sanborn",
      "West Seneca": "west-seneca",
      Williamsville: "williamsville",
    };
    const sample = SNAPSHOT_JOBS.at(0);
    if (!sample) {
      throw new Error("Expected a current snapshot job");
    }
    for (const [city, slug] of Object.entries(legacy)) {
      const job = {
        ...sample,
        location: {
          ...sample.location,
          city: city.toUpperCase(),
          region: "NY",
        },
      };
      expect(buildJobCollections([job], publicCityName)).toMatchObject([
        { slug, label: city },
      ]);
    }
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

  it("indexes fact-rich jobs and collections with enough published openings", () => {
    const sparse = publicJobFixture();
    const rich = publicJobFixture({
      workMode: "onsite",
      employmentType: "full_time",
      postedAt: "2026-10-25",
    });
    expect(isIndexableJob(sparse)).toBe(false);
    expect(isIndexableJob(rich)).toBe(true);
    const collections = buildJobCollections(
      [
        ...Array.from({ length: 3 }, (_, i) => ({ ...rich, id: `rich-${i}` })),
        ...Array.from({ length: 2 }, (_, i) => ({
          ...sparse,
          id: `small-${i}`,
          employer: "Small Employer",
        })),
      ],
      employerName,
    );
    expect(
      collections
        .filter(isIndexableCollection)
        .map((collection) => collection.label),
    ).toEqual(["Fixture Employer"]);
  });
});
