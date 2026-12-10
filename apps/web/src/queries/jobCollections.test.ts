import * as jobsRead from "@/jobs/publicRead";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";
import { describe, expect, it, vi } from "vitest";

import { jobPath, sectorCollectionPath } from "@/jobs/publicPresentation";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import { getJobFacetPage, getPartTimeTownPage } from "./jobFacets";
import { getBuffaloNowProjection } from "./buffaloNow";
import {
  getJobCollectionProjection,
  listJobBrowseLinks,
  listJobCollectionSlugs,
} from "./jobCollections";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const SNAPSHOT_READ_DATE = SNAPSHOT_READ_AT.toISOString().slice(0, 10);
const SNAPSHOT_READ_ISO = SNAPSHOT_READ_AT.toISOString();

describe("public Job collection projections", () => {
  it("derives a source-backed employer collection from Buffalo Now", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const employer = now.data.jobs
      .find((job) => job.employerPath)
      ?.employerPath.split("/")
      .at(-1);
    expect(employer).toBeTruthy();
    if (!employer) {
      throw new Error("Expected a current employer collection");
    }

    const projection = getJobCollectionProjection("employer", employer, now);

    expect(projection).toMatchObject({
      kind: "buffalo-now",
      scope: { kind: "public" },
      data: {
        collection: { kind: "employer", slug: employer },
      },
    });
    expect(projection?.data.jobs.length).toBeGreaterThan(0);
    expect(projection?.evidence.length).toBeGreaterThan(0);
    expect(
      projection?.data.jobs.every((job) =>
        projection.evidence.some(
          (evidence) => evidence.sourceId === job.sourceId,
        ),
      ),
    ).toBe(true);
  });

  it("publishes canonical route slugs for every collection family", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);

    expect(listJobCollectionSlugs("employer", now).length).toBeGreaterThan(0);
    expect(listJobCollectionSlugs("location", now)).toContain("buffalo");
    expect(listJobCollectionSlugs("sector", now)).toContain("manufacturing");
  });

  it("keeps raw street and postal details outside grouped Explore records", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const buffalo = getJobCollectionProjection("location", "buffalo", now);
    expect(buffalo).not.toBeNull();
    expect(
      buffalo?.data.jobs.every(
        (job) =>
          job.location.includes("Buffalo") &&
          !/\b\d{5}(?:-\d{4})?\b/.test(job.location),
      ),
    ).toBe(true);
  });

  it("counts each source's stated schedule and links a town to other towns", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const buffalo = getJobCollectionProjection("location", "buffalo", now);
    if (!buffalo) {
      throw new Error("Expected a Buffalo location collection");
    }
    const { jobs, facts, relatedGroups } = buffalo.data;

    expect(facts.fullTime).toBe(
      jobs.filter((job) => job.employmentType === "full_time").length,
    );
    expect(facts.partTime).toBe(
      jobs.filter((job) => job.employmentType === "part_time").length,
    );
    const towns = relatedGroups.find(
      (group) => group.title === "Nearby towns hiring",
    );
    expect(towns?.links.length).toBeGreaterThan(0);
    expect(
      towns?.links.every(
        (link) =>
          link.href.startsWith("/jobs/location/") &&
          link.href !== "/jobs/location/buffalo" &&
          link.count >= 3,
      ),
    ).toBe(true);
  });

  it("links town and field pages to indexable role pages", () => {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    const roleCounts = new Map(
      listJobCollectionSlugs("role", now).map((slug) => [
        `/jobs/role/${slug}`,
        getJobCollectionProjection("role", slug, now)!.data.jobs.length,
      ]),
    );
    for (const [kind, slug] of [
      ["location", "buffalo"],
      ["sector", "healthcare"],
    ] as const) {
      const roles = getJobCollectionProjection(
        kind,
        slug,
        now,
      )?.data.relatedGroups.find((group) => group.title === "Roles");
      expect(roles?.links.length).toBeGreaterThan(0);
      expect(
        roles?.links.every(
          (link) => (roleCounts.get(link.href) ?? 0) >= 5 && link.count > 0,
        ),
      ).toBe(true);
    }
  });

  it("never lists a posting whose page closed earlier the same day", () => {
    const readAt = "2026-08-11T16:00:00.000Z";
    const makeJob = (id: string, deadline: string | null) =>
      publishedJob(
        normalizeJobPosting({
          source: {
            sourceId: "test-source",
            organization: "Test Employer",
            sourceUrl: "https://example.com/careers",
            sourceTier: "canonical-employer",
            sector: "manufacturing",
            geography: "Buffalo, NY",
            platform: "Test ATS",
            verifiedAt: "2026-08-10",
          },
          sourceId: "test-source",
          externalId: id,
          title: `Technician ${id}`,
          employer: "Test Employer",
          url: `https://example.com/jobs/${id}`,
          applicationUrl: `https://example.com/jobs/${id}`,
          location: "Buffalo, NY",
          opportunityKind: "job",
          employmentType: "part_time",
          sector: "manufacturing",
          sourceTier: "canonical-employer",
          freshness: "current",
          deadline,
        }),
        "2026-08-10T12:00:00.000Z",
        "checked-at-source",
      );
    const closing = makeJob("closing", "2026-08-10");
    const current = makeJob("current", null);
    const read = jobsRead.readPublishedJobs;
    const spy = vi
      .spyOn(jobsRead, "readPublishedJobs")
      .mockImplementation((at) =>
        read(at, {
          ...PUBLISHED_JOBS_SNAPSHOT,
          generatedAt: "2026-08-10T12:00:00.000Z",
          jobs: [closing, current],
          sourceRuns: [],
        }),
      );
    try {
      const now = getBuffaloNowProjection("2026-08-11", readAt);
      expect(now.data.jobs.map((job) => job.detailPath)).toEqual([
        jobPath(current),
      ]);
      spy.mockClear();
      for (const kind of ["employer", "location", "sector"] as const) {
        const slugs = listJobCollectionSlugs(kind, now);
        expect(slugs).toHaveLength(1);
        expect(
          getJobCollectionProjection(kind, slugs[0]!, now)?.data.jobs.map(
            (job) => job.detailPath,
          ),
        ).toEqual([jobPath(current)]);
      }
      for (const page of [
        getJobFacetPage("part-time", now),
        getPartTimeTownPage("buffalo", now),
      ]) {
        expect(page?.projection.data.jobs.map((job) => job.detailPath)).toEqual(
          [jobPath(current)],
        );
      }
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
  });
});

describe("the unknown sector", () => {
  // No source named these jobs' field, so "Unknown jobs" is never a page.
  function withUnknownSector() {
    const now = getBuffaloNowProjection(SNAPSHOT_READ_DATE, SNAPSHOT_READ_ISO);
    // Six Buffalo jobs whose source named no field, so a town page holds some.
    let left = 6;
    const jobs = now.data.jobs.map((job) =>
      job.city === "Buffalo" && left-- > 0
        ? {
            ...job,
            sector: "unknown" as const,
            sectorPath: "/jobs/sector/unknown",
          }
        : job,
    );
    return { ...now, data: { ...now.data, jobs } };
  }

  it("gets no collection page", () => {
    const now = withUnknownSector();
    expect(getJobCollectionProjection("sector", "unknown", now)).toBeNull();
    expect(listJobCollectionSlugs("sector", now)).not.toContain("unknown");
  });

  it("is never a browse or related link", () => {
    const now = withUnknownSector();
    expect(listJobBrowseLinks(now).map((link) => link.href)).not.toContain(
      "/jobs/sector/unknown",
    );
    const buffalo = getJobCollectionProjection("location", "buffalo", now);
    expect(
      buffalo?.data.relatedGroups
        .flatMap((group) => group.links)
        .map((link) => link.href),
    ).not.toContain("/jobs/sector/unknown");
  });

  it("is not counted as a field represented", () => {
    const now = withUnknownSector();
    const buffalo = getJobCollectionProjection("location", "buffalo", now);
    if (!buffalo) {
      throw new Error("Expected a Buffalo location collection");
    }
    const named = new Set(
      buffalo.data.jobs
        .map((job) => job.sector)
        .filter((sector) => sector !== "unknown"),
    );
    expect(buffalo.data.jobs.some((job) => job.sector === "unknown")).toBe(
      true,
    );
    expect(buffalo.data.facts.sectors).toBe(named.size);
  });

  it("sends a job's field link to the jobs index", () => {
    expect(sectorCollectionPath("unknown")).toBe("/jobs");
    expect(sectorCollectionPath(null)).toBe("/jobs");
    expect(sectorCollectionPath("manufacturing")).toBe(
      "/jobs/sector/manufacturing",
    );
  });
});
