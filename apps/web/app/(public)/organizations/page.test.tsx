import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { directoryItem, websiteHost } from "./directoryItems";
import { OrganizationIndex } from "./OrganizationIndex";
import { metadata } from "./page";
import { organizationsCollectionJsonLd } from "./structuredData";

import type { OrganizationPublicProjectionV1 } from "@/organizations/contracts";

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
    expect(screen.getByRole("link", { name: /^ARCA/i })).toHaveAttribute(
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
    } as const;
    const item = directoryItem(
      {
        ...projection,
        organization: {
          ...projection.organization,
          canonicalWebsite: "https://www.hiring.example.org/about",
          stewardship: "stewarded",
        },
        events: [
          { ...event, occurrenceDates: ["2026-11-01", "2026-12-02"] },
          { ...event, recordId: "b", occurrenceDates: ["2026-11-20"] },
        ],
      },
      "2026-11-15",
    );
    expect(item).toMatchObject({
      slug: "hiring",
      jobCount: 0,
      eventCount: 2,
      website: "hiring.example.org",
      nextEventDate: "2026-11-20",
      managed: true,
    });
    expect(directoryItem(projection, "2026-11-15")).toMatchObject({
      website: null,
      nextEventDate: null,
      managed: false,
    });
    expect(websiteHost("not a url")).toBeNull();
  });
});
