import { describe, expect, it } from "vitest";

import {
  buildJobOrganizationCatalog,
  jobOrganizationId,
  type JobOrganizationCatalog,
} from "./jobOrganizations";

import type { PublishedJob } from "@/jobs/publishedSnapshot";
import { publishedJob } from "@/jobs/facts";
import { normalizeJobPosting } from "@/jobs/normalize";

function job(id: string, employer: string): PublishedJob {
  const normalized = normalizeJobPosting({
    id,
    externalId: id,
    sourceId: "source-1",
    title: `Role ${id}`,
    employer,
    source: {
      sourceId: "source-1",
      organization: employer,
      sourceUrl: "https://example.com/jobs",
      sourceTier: "canonical-employer",
      sector: "professional_services",
    },
    location: "Buffalo, NY",
    applicationUrl: `https://example.com/jobs/${id}`,
    freshness: "current",
  });
  return publishedJob(
    normalized,
    "2026-08-17T12:00:00.000Z",
    "checked-at-source",
  );
}

describe("job organization catalog", () => {
  it("keeps stable organizations after their active openings change", () => {
    const first = buildJobOrganizationCatalog(
      null,
      [job("1", "Example Works"), job("2", "Example Works")],
      "2026-08-17T12:00:00.000Z",
    );
    const second = buildJobOrganizationCatalog(
      first,
      [],
      "2026-08-18T12:00:00.000Z",
    );

    expect(first.organizations[0]).toMatchObject({
      id: jobOrganizationId("Example Works"),
      activeOpeningCount: 2,
    });
    expect(second.organizations[0]).toMatchObject({
      id: jobOrganizationId("Example Works"),
      activeOpeningCount: 0,
      firstSeenAt: "2026-08-17T12:00:00.000Z",
      lastSeenAt: "2026-08-17T12:00:00.000Z",
    } satisfies Partial<JobOrganizationCatalog["organizations"][number]>);
  });

  it("folds previously separate records for one name into one organization", () => {
    const record = {
      name: "Example Works",
      aliases: [],
      activeOpeningCount: 0,
      observedLocations: ["Buffalo, NY"],
    };
    const catalog = buildJobOrganizationCatalog(
      {
        schemaVersion: 1,
        generatedAt: "2026-08-10T12:00:00.000Z",
        organizations: [
          {
            ...record,
            id: "organization:example-works-a",
            firstSeenAt: "2026-08-02T12:00:00.000Z",
            lastSeenAt: "2026-08-05T12:00:00.000Z",
            sourceIds: ["source-a"],
          },
          {
            ...record,
            id: "organization:example-works-b",
            firstSeenAt: "2026-08-01T12:00:00.000Z",
            lastSeenAt: "2026-08-03T12:00:00.000Z",
            sourceIds: ["source-b"],
          },
        ],
      },
      [],
      "2026-08-17T12:00:00.000Z",
    );

    expect(catalog.organizations).toEqual([
      expect.objectContaining({
        id: jobOrganizationId("Example Works"),
        firstSeenAt: "2026-08-01T12:00:00.000Z",
        lastSeenAt: "2026-08-05T12:00:00.000Z",
        sourceIds: ["source-a", "source-b"],
      }),
    ]);
  });

  it("never substitutes a job board for a missing hiring organization", () => {
    const opening = job("1", "Example Works");

    expect(() =>
      buildJobOrganizationCatalog(
        null,
        [
          {
            ...opening,
            employer: null,
            source: { ...opening.source, organization: "Regional Job Board" },
          },
        ],
        "2026-08-17T12:00:00.000Z",
      ),
    ).toThrow("does not identify a hiring organization");
  });

  it("keeps the hiring organization distinct from an aggregating job board", () => {
    const opening = job("1", "Example Works");
    const catalog = buildJobOrganizationCatalog(
      null,
      [
        {
          ...opening,
          source: { ...opening.source, organization: "Regional Job Board" },
        },
      ],
      "2026-08-17T12:00:00.000Z",
    );

    expect(catalog.organizations).toEqual([
      expect.objectContaining({
        id: jobOrganizationId("Example Works"),
        name: "Example Works",
      }),
    ]);
  });
});

describe("job organization catalog opt-outs", () => {
  it("drops an employer that asked to be removed, including its earlier record", () => {
    const previous: JobOrganizationCatalog = {
      schemaVersion: 1,
      generatedAt: "2026-08-17T12:00:00.000Z",
      organizations: [
        {
          id: jobOrganizationId("Floe"),
          name: "Floe",
          aliases: [],
          firstSeenAt: "2026-08-12T12:01:58.186Z",
          lastSeenAt: "2026-09-26T03:40:24.887Z",
          activeOpeningCount: 0,
          sourceIds: ["43north-jobs-43north-org-jobs"],
          observedLocations: ["Buffalo"],
        },
      ],
    };
    const catalog = buildJobOrganizationCatalog(
      previous,
      [job("a", "Floe"), job("b", "Example Works")],
      "2026-10-14T15:30:53.908Z",
    );
    expect(
      catalog.organizations.map((organization) => organization.name),
    ).toEqual(["Example Works"]);
  });
});
