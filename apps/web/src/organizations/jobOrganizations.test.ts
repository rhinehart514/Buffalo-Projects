import { describe, expect, it } from "vitest";

import {
  buildJobOrganizationCatalog,
  jobOrganizationId,
  type JobOrganizationCatalog,
} from "./jobOrganizations";

import type { PublishedJob } from "@/jobs/publishedSnapshot";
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
  return {
    ...normalized,
    checkedAt: "2026-08-17T12:00:00.000Z",
    evidenceBasis: "checked-at-source",
  };
}

describe("job organization catalog", () => {
  it("preserves an established legacy identity for the same source and alias", () => {
    const first = buildJobOrganizationCatalog(
      null,
      [job("1", "Example Works")],
      "2026-08-17T12:00:00.000Z",
    );
    const previous: JobOrganizationCatalog = {
      ...first,
      organizations: [
        {
          ...first.organizations[0]!,
          id: "organization:legacy-example-works",
          aliases: ["Example Works Inc"],
        },
      ],
    };
    const refreshed = buildJobOrganizationCatalog(
      previous,
      [job("2", "Example Works Inc")],
      "2026-09-10T12:00:00.000Z",
    );

    expect(refreshed.organizations).toHaveLength(1);
    expect(refreshed.organizations[0]).toMatchObject({
      id: "organization:legacy-example-works",
      name: "Example Works",
      activeOpeningCount: 1,
      firstSeenAt: "2026-08-17T12:00:00.000Z",
      lastSeenAt: "2026-09-10T12:00:00.000Z",
    });
  });

  it("does not reuse a same-name identity from another source", () => {
    const previous = buildJobOrganizationCatalog(
      null,
      [job("1", "Example Works")],
      "2026-08-17T12:00:00.000Z",
    );
    const refreshed = buildJobOrganizationCatalog(
      previous,
      [{ ...job("2", "Example Works"), sourceId: "source-2" }],
      "2026-09-10T12:00:00.000Z",
    );

    expect(refreshed.organizations).toHaveLength(2);
    expect(refreshed.organizations).toContainEqual(
      expect.objectContaining({
        id: jobOrganizationId("Example Works", "source-2"),
        activeOpeningCount: 1,
      }),
    );
  });

  it("does not choose arbitrarily between conflicting prior source identities", () => {
    const first = buildJobOrganizationCatalog(
      null,
      [job("1", "Example Works")],
      "2026-08-17T12:00:00.000Z",
    );
    const previous: JobOrganizationCatalog = {
      ...first,
      organizations: [
        { ...first.organizations[0]!, id: "organization:legacy-one" },
        { ...first.organizations[0]!, id: "organization:legacy-two" },
      ],
    };
    const refreshed = buildJobOrganizationCatalog(
      previous,
      [job("2", "Example Works")],
      "2026-09-10T12:00:00.000Z",
    );

    expect(refreshed.organizations).toContainEqual(
      expect.objectContaining({
        id: jobOrganizationId("Example Works", "source-1"),
        activeOpeningCount: 1,
      }),
    );
    expect(
      refreshed.organizations
        .filter((organization) =>
          organization.id.startsWith("organization:legacy-"),
        )
        .every((organization) => organization.activeOpeningCount === 0),
    ).toBe(true);
  });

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
      id: jobOrganizationId("Example Works", "source-1"),
      activeOpeningCount: 2,
    });
    expect(second.organizations[0]).toMatchObject({
      id: jobOrganizationId("Example Works", "source-1"),
      activeOpeningCount: 0,
      firstSeenAt: "2026-08-17T12:00:00.000Z",
      lastSeenAt: "2026-08-17T12:00:00.000Z",
    } satisfies Partial<JobOrganizationCatalog["organizations"][number]>);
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
        id: jobOrganizationId("Example Works", "source-1"),
        name: "Example Works",
      }),
    ]);
  });
});
