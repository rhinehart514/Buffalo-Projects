import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findPublicOrganization } = vi.hoisted(() => ({
  findPublicOrganization: vi.fn(),
}));

vi.mock("@/organizations/capabilities", () => ({
  findPublicOrganization,
}));
vi.mock("@/organizations/offerings", () => ({
  createOrganizationOfferings: () => ({ list: vi.fn().mockResolvedValue([]) }),
}));
import { OrganizationPublicView } from "./OrganizationPublicView";
import OrganizationPage, { generateMetadata } from "./page";

const projection = {
  schemaVersion: 1,
  projectionVersion: "1.0.0",
  generatedAt: "2026-09-02T12:00:00.000Z",
  organization: {
    id: "organization:test",
    slug: "test-organization",
    displayName: "Test Organization",
    aliases: ["Test Org"],
    identityState: "reviewed",
    lifecycle: "active",
    stewardship: "unclaimed",
    canonicalWebsite: "https://test.example.org",
    authoredDescription: "A source-backed test organization.",
    authoredLinks: [
      { kind: "website", label: "Website", url: "https://test.example.org" },
    ],
    revision: 2,
  },
  jobs: [
    {
      recordType: "jobs.opening",
      recordId: "opening-1",
      title: "Product builder",
      href: "/jobs/product-builder",
      locationLabel: "Buffalo, NY",
      sourceId: "jobs-source",
      sourceUrl: "https://test.example.org/careers",
      observedAt: "2026-09-02T10:00:00.000Z",
    },
  ],
  events: [
    {
      recordType: "events.event",
      recordId: "event-1",
      name: "Open studio",
      href: "/events/open-studio",
      occurrenceDates: ["2026-09-10"],
      venueLabel: "Buffalo, NY",
      sourceId: "events-source",
      sourceUrl: "https://test.example.org/events",
      observedAt: "2026-09-02T11:00:00.000Z",
    },
  ],
  sources: [
    {
      sourceId: "jobs-source",
      ownerName: "Test Organization careers",
      canonicalUrl: "https://test.example.org/careers",
      observedAt: "2026-09-02T10:00:00.000Z",
      status: "observed",
    },
  ],
  observedLocations: ["Buffalo, NY"],
  corrections: {
    href: "/organizations/test-organization/corrections",
    note: "Source-backed correction path",
  },
} as const;

beforeEach(() => {
  vi.clearAllMocks();
  findPublicOrganization.mockResolvedValue({ found: true, projection });
});

describe("OrganizationPage", () => {
  it("renders authored identity beside source-owned activity", async () => {
    const element = await OrganizationPage({
      params: Promise.resolve({ slug: "test-organization" }),
    });
    render(element);

    expect(
      screen.getByRole("heading", { name: "Test Organization" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("A source-backed test organization."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Product builder" }),
    ).toHaveAttribute("href", "/jobs/product-builder");
    expect(screen.getByRole("link", { name: "Open studio" })).toHaveAttribute(
      "href",
      "/events/open-studio",
    );
    expect(screen.getByText("Thu, Sep 10 · Buffalo, NY")).toBeInTheDocument();
    expect(screen.queryByText(/jobs-source/)).not.toBeInTheDocument();
    expect(screen.getByText("Where this comes from")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "test.example.org ↗" }),
    ).toHaveAttribute("href", "https://test.example.org/careers");
    expect(
      screen.getByRole("link", { name: /Request access/ }),
    ).toHaveAttribute("href", "/organizations/test-organization/claim");
  });

  it("summarizes listings and hides empty sections when nothing is authored", async () => {
    findPublicOrganization.mockResolvedValue({
      found: true,
      projection: {
        ...projection,
        organization: {
          ...projection.organization,
          canonicalWebsite: null,
          authoredDescription: null,
          authoredLinks: [],
        },
        jobs: [],
      },
    });
    const element = await OrganizationPage({
      params: Promise.resolve({ slug: "test-organization" }),
    });
    render(element);

    expect(
      screen.getByText("Test Organization hosts Open studio on Thu, Sep 10."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Open roles" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Open roles/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Upcoming events/ }),
    ).toHaveAttribute("href", "#organization-events");
  });

  it("shows benchmarks only when there is enough evidence", () => {
    const { rerender } = render(
      <OrganizationPublicView
        projection={projection}
        benchmarks={{
          pay: { listed: 2, total: 3, othersShare: 0.25 },
          clashes: { shared: 1, total: 4, othersShare: 0.35 },
        }}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "How Test Organization compares" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "2 of 3 open roles state pay. Across other Buffalo employers, 25% do.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("67%")).toBeInTheDocument();
    expect(screen.getByText("25%", { selector: "strong" })).toBeInTheDocument();

    rerender(
      <OrganizationPublicView
        projection={projection}
        benchmarks={{ pay: null, clashes: null }}
      />,
    );
    expect(
      screen.queryByRole("heading", { name: /compares/ }),
    ).not.toBeInTheDocument();
  });

  it("uses the stable Organization URL in metadata", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "test-organization" }),
    });

    expect(metadata.title).toEqual({
      absolute:
        "Test Organization in Buffalo: events and open roles | Buffalo Projects",
    });
    expect(metadata.alternates).toEqual({
      canonical: "https://buffaloprojects.com/organizations/test-organization",
    });
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });

  it("keeps a page with nothing to show out of search", async () => {
    findPublicOrganization.mockResolvedValue({
      found: true,
      projection: {
        ...projection,
        organization: { ...projection.organization, authoredDescription: null },
        jobs: [],
        events: [],
      },
    });
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "test-organization" }),
    });

    expect(metadata.title).toEqual({
      absolute: "Test Organization in Buffalo | Buffalo Projects",
    });
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it("links the organization entity into the breadcrumb trail", async () => {
    const element = await OrganizationPage({
      params: Promise.resolve({ slug: "test-organization" }),
    });
    const { container } = render(element);
    const script = container.querySelector(
      'script[type="application/ld+json"]',
    );
    const graph = JSON.parse(script?.innerHTML ?? "{}")["@graph"];

    expect(graph[1]).toMatchObject({
      "@id":
        "https://buffaloprojects.com/organizations/test-organization#organization",
      areaServed: [{ "@type": "Place", name: "Buffalo, NY" }],
    });
    expect(
      graph[2].itemListElement.map((item: { name: string }) => item.name),
    ).toEqual(["Buffalo Projects", "Organizations", "Test Organization"]);
  });
});
