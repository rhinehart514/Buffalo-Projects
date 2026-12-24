import { render as renderInPage, screen } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";

import { directoryFigures, directoryItem } from "./directoryItems";
import { OrganizationIndex } from "./OrganizationIndex";
import { metadata } from "./page";
import { organizationsCollectionJsonLd } from "./structuredData";

import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { displayHost } from "@/lib/displayHost";

/** The grid keeps its sort in the address, so it renders under nuqs. */
function render(page: ReactElement) {
  return renderInPage(page, { wrapper: NuqsTestingAdapter });
}

function organization(
  slug: string,
  jobs: OrganizationPublicProjectionV1["jobs"],
): OrganizationPublicProjectionV1 {
  return {
    schemaVersion: 1,
    projectionVersion: "1.0.0",
    generatedAt: "2026-10-19T12:00:00.000Z",
    organization: {
      id: `organization:${slug}`,
      slug,
      displayName: slug.toUpperCase(),
      aliases: [],
      identityState: "provisional",
      lifecycle: "active",
      stewardship: "unclaimed",
      canonicalWebsite: null,
      authoredDescription: null,
      authoredLinks: [],
      revision: 1,
    },
    jobs,
    events: [],
    sources: [],
    observedLocations: [],
    corrections: { href: `/organizations/${slug}/corrections`, note: "" },
  };
}

describe("OrganizationsPage", () => {
  it("routes published Organizations without inventing observation dates", () => {
    render(
      <OrganizationIndex
        organizations={[
          {
            identityState: "reviewed",
            name: "ARCA",
            slug: "arca",
            jobCount: 0,
            eventCount: 0,
            location: null,
          },
        ]}
      />,
    );
    expect(screen.getByRole("link", { name: "ARCA" })).toHaveAttribute(
      "href",
      "/organizations/arca",
    );
    expect(screen.getByText("1 organization")).toBeVisible();
    expect(screen.queryByText(/Observed/)).not.toBeInTheDocument();
  });

  it("publishes canonical metadata", () => {
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/organizations",
    });
  });

  it("lists only search-open organization pages in its structured data", () => {
    const nurse = {
      recordType: "jobs.opening",
      recordId: "nurse",
      title: "Nurse",
      href: "/jobs/nurse",
      locationLabel: "Buffalo, NY",
      sourceId: "source",
      sourceUrl: null,
      observedAt: "2026-10-18T12:00:00.000Z",
    } as const;
    const data = organizationsCollectionJsonLd(
      [organization("hiring", [nurse]), organization("empty", [])],
      "Directory",
    );
    expect(data["@type"]).toBe("CollectionPage");
    expect(data.mainEntity.numberOfItems).toBe(1);
    expect(data.mainEntity.itemListElement[0]?.item).toMatchObject({
      "@id": "https://buffaloprojects.com/organizations/hiring#organization",
      url: "https://buffaloprojects.com/organizations/hiring",
    });
  });

  it("builds a row from only what the projection says", () => {
    const projection = organization("hiring", []);
    const event = {
      recordType: "events.event",
      recordId: "clinic",
      name: "Clinic",
      href: "/events/clinic",
      venueLabel: null,
      sourceId: "source",
      sourceUrl: null,
      observedAt: "2026-10-18T12:00:00.000Z",
      occurrenceDates: ["2026-11-20"],
    } as const;
    const source = {
      sourceId: "a",
      ownerName: "Hiring",
      canonicalUrl: "https://hiring.example.org/jobs",
      observedAt: "2026-10-20T12:00:00.000Z",
      status: "observed",
    } as const;
    const item = directoryItem({
      ...projection,
      organization: {
        ...projection.organization,
        canonicalWebsite: "https://www.hiring.example.org/about",
      },
      events: [event, { ...event, recordId: "b" }],
      observedLocations: ["Buffalo, NY; Amherst, NY", "Buffalo, NY"],
      sources: [
        source,
        // A failed read confirms nothing, however recent.
        {
          ...source,
          sourceId: "b",
          observedAt: "2026-10-23T12:00:00.000Z",
          status: "failed",
        },
        { ...source, sourceId: "c", observedAt: "2026-10-21T12:00:00.000Z" },
      ],
    });
    expect(item).toEqual({
      identityState: "provisional",
      name: "HIRING",
      aliases: [],
      slug: "hiring",
      jobCount: 0,
      eventCount: 2,
      location: "Buffalo, NY, Amherst, NY",
      // Its events by name, each once: it lists no roles.
      openings: ["Clinic"],
      website: "hiring.example.org",
      confirmedAt: "2026-10-21T12:00:00.000Z",
      // Read weeks ago, and its only dates are past.
      fresh: false,
      nextEventDate: null,
      mark: null,
    });
    expect(directoryItem(projection)).toMatchObject({
      website: null,
      location: null,
      confirmedAt: null,
    });
    expect(displayHost("not a url")).toBeNull();
    // The logo we hold for it, by its name; letters for one we hold none for.
    expect(directoryItem(organization("no-logo-held", [])).mark).toBeNull();
    const tapecon = organization("tapecon", []);
    expect(
      directoryItem({
        ...tapecon,
        organization: { ...tapecon.organization, displayName: "Tapecon" },
      }).mark,
    ).toBe("/jobs/brands/tapecon-mark.png");
  });

  it("counts listed, hiring and hosting events from the rows it lists", () => {
    const row = (jobCount: number, eventCount: number) => ({
      identityState: "reviewed",
      name: `Org ${jobCount}${eventCount}`,
      slug: `org-${jobCount}-${eventCount}`,
      jobCount,
      eventCount,
      location: null,
    });
    expect(
      directoryFigures([row(3, 0), row(0, 2), row(1, 1), row(0, 0)]),
    ).toEqual([
      { value: "4", label: "listed" },
      { value: "2", label: "hiring" },
      { value: "2", label: "hosting events" },
    ]);
  });
});
