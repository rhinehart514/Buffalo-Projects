import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { findPublicOrganization, listOrganizationCredits } = vi.hoisted(() => ({
  findPublicOrganization: vi.fn(),
  listOrganizationCredits: vi.fn(),
}));

vi.mock("@/organizations/capabilities", () => ({
  findPublicOrganization,
}));
vi.mock("@/organizations/offerings", () => ({
  createOrganizationOfferings: () => ({ list: vi.fn().mockResolvedValue([]) }),
}));
import { OrganizationPublicView } from "./OrganizationPublicView";
import { createOrganizationPage, generateMetadata } from "./view";
const OrganizationPage = createOrganizationPage(
  listOrganizationCredits,
  async () => new Map(),
);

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
  listOrganizationCredits.mockResolvedValue([]);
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
    // The event's cover leads the row; the line under the name says the day.
    expect(screen.getByText("Thu, Sep 10 · Buffalo, NY")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Listed on test.example.org" }),
    ).toHaveAttribute("href", "https://test.example.org/events");
    // With roles open, the one blue move goes to them.
    expect(
      screen.getByRole("link", { name: "See open roles" }),
    ).toHaveAttribute("href", "#organization-jobs");
    expect(screen.queryByText(/jobs-source/)).not.toBeInTheDocument();
    expect(screen.getByText("Where this comes from")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "test.example.org ↗" }),
    ).toHaveAttribute("href", "https://test.example.org/careers");
    // Nobody keeps the page yet: it is claimed right here, with a work email.
    expect(
      screen.getByRole("heading", { name: /^Is this .+\?$/u }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    // A visitor sees none of a team's controls.
    expect(screen.queryByText("Roles we read")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add a role, event or program/u }),
    ).not.toBeInTheDocument();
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
      screen.getByRole("link", { name: "Hosting 1 event." }),
    ).toHaveAttribute("href", "#organization-events");
    expect(
      screen.getByText(/Next: Open studio, Thu, Sep 10\./),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Open roles" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: /Open roles/ }),
    ).not.toBeInTheDocument();
    // With no roles, the one blue move opens the next event itself.
    expect(
      screen.getByRole("link", { name: "See the next event" }),
    ).toHaveAttribute("href", "/events/open-studio");
  });

  it("states the host's past events on record above its upcoming events", () => {
    const record = "14 past events on record since March 2026. Next on Sep 10.";
    const { rerender } = render(
      <OrganizationPublicView projection={projection} eventRecord={record} />,
    );
    const events = screen.getByRole("region", { name: "Upcoming events" });
    expect(within(events).getByText(record)).toBeInTheDocument();

    rerender(<OrganizationPublicView projection={projection} />);
    expect(screen.queryByText(/on record since/)).not.toBeInTheDocument();
  });

  it("names the site its events are listed on once, not on every event", () => {
    const second = {
      ...projection.events[0]!,
      recordId: "event-2",
      name: "Night market",
      href: "/events/night-market",
      sourceUrl: "https://test.example.org/events/night-market",
    };
    const sources = [
      ...projection.sources,
      {
        sourceId: "events-source",
        ownerName: "Test Organization events",
        canonicalUrl: "https://test.example.org/events",
        observedAt: "2026-09-02T11:00:00.000Z",
        status: "observed" as const,
      },
    ];
    const { rerender } = render(
      <OrganizationPublicView
        projection={{
          ...projection,
          events: [...projection.events, second],
          sources,
        }}
      />,
    );
    const events = screen.getByRole("region", { name: "Upcoming events" });
    const listed = within(events).getAllByRole("link", { name: /^Listed on/u });
    expect(listed).toHaveLength(1);
    // Several events point at the page they were read from on that site.
    expect(listed[0]).toHaveAttribute(
      "href",
      "https://test.example.org/events",
    );

    // From two sites, each event says where it was listed.
    rerender(
      <OrganizationPublicView
        projection={{
          ...projection,
          events: [
            ...projection.events,
            { ...second, sourceUrl: "https://other.example.org/market" },
          ],
          sources,
        }}
      />,
    );
    expect(
      within(
        screen.getByRole("region", { name: "Upcoming events" }),
      ).getAllByRole("link", { name: /^Listed on/u }),
    ).toHaveLength(2);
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

    // Past 60 characters the site name goes, so the page's own words show.
    expect(metadata.title).toEqual({
      absolute: "Test Organization in Buffalo: events and open roles",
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

  it("credits projects and invites builders only when someone manages the organization", async () => {
    listOrganizationCredits.mockResolvedValueOnce([
      {
        id: "engagement-1",
        role: "requester",
        label: "Built for",
        organizationId: "organization:test",
        organizationName: "Test Organization",
        organizationSlug: "test-organization",
        projectTitle: "Room booking",
        projectPath: "/b/maker/room-booking",
        creditedAt: "2026-10-07T15:00:00.000Z",
      },
    ]);
    findPublicOrganization.mockResolvedValueOnce({
      found: true,
      projection: {
        ...projection,
        organization: { ...projection.organization, stewardship: "stewarded" },
      },
    });
    const element = await OrganizationPage({
      params: Promise.resolve({ slug: "test-organization" }),
    });
    render(element);
    expect(screen.getByRole("link", { name: "Room booking" })).toHaveAttribute(
      "href",
      "/b/maker/room-booking",
    );
    expect(screen.getByText(/Built for Test Organization/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Connect your project/ }),
    ).toHaveAttribute("href", "/app/connect/test-organization");
  });

  it("renders without credits when they can't be read, and hides connect for unmanaged organizations", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    listOrganizationCredits.mockRejectedValueOnce(new Error("offline"));
    const element = await OrganizationPage({
      params: Promise.resolve({ slug: "test-organization" }),
    });
    render(element);
    expect(
      screen.queryByRole("link", { name: /Connect your project/ }),
    ).toBeNull();
    expect(screen.queryByRole("heading", { name: "Projects" })).toBeNull();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("offers project briefs to builders", () => {
    render(
      <OrganizationPublicView
        projection={projection}
        offerings={[
          {
            id: "brief",
            title: "Booking page",
            kind: "project",
            description: "Build our booking page.",
            audience: "Builders",
            action: "Volunteer",
            url: "https://test.example.org/brief",
            deadline: null,
          },
        ]}
        connectHref="/app/connect/test-organization"
      />,
    );
    expect(
      screen.getByRole("link", {
        name: /Take this on with a Buffalo Projects project/,
      }),
    ).toHaveAttribute("href", "/app/connect/test-organization?offering=brief");
    // With nothing credited yet, connecting is offered beside the page, not
    // as an empty Projects section.
    expect(
      screen.getByRole("link", { name: /Connect your project/ }),
    ).toHaveAttribute("href", "/app/connect/test-organization");
    expect(
      screen.queryByRole("heading", { name: "Projects" }),
    ).not.toBeInTheDocument();
  });

  it("says what is true now and who stands behind the page", () => {
    render(
      <OrganizationPublicView
        projection={projection}
        nowMs={Date.parse("2026-09-04T12:00:00.000Z")}
      />,
    );
    expect(
      screen.getByRole("link", { name: "Hiring for 1 role." }),
    ).toHaveAttribute("href", "#organization-jobs");
    expect(
      screen.getByText(
        /Built from public listings\. Test Organization has not confirmed this page yet\. Read Sep 2, 2 days ago\./,
      ),
    ).toBeInTheDocument();
    // A visual mark distinguishes an organization from a person.
    expect(screen.getByText("TO")).toBeInTheDocument();
  });

  it("leads with a sentence and keeps every opening linked to its own posting", () => {
    const repeated = (id: string, title: string, locationLabel: string) => ({
      ...projection.jobs[0],
      recordId: id,
      title,
      href: `/jobs/${id}`,
      locationLabel,
    });
    const many = [
      repeated("a1", "Certified Nursing Assistant", "Buffalo, NY"),
      repeated("a2", "Certified Nursing Assistant", "Lackawanna, NY"),
      ...Array.from({ length: 13 }, (_, index) =>
        repeated(
          `b${index}`,
          `Specialist ${String.fromCharCode(65 + index)}`,
          "Buffalo, NY",
        ),
      ),
    ];
    render(
      <OrganizationPublicView projection={{ ...projection, jobs: many }} />,
    );
    const roles = screen.getByRole("region", {
      name: "Hiring for 15 roles: none with pay posted.",
    });
    const jobHrefs = within(roles)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href): href is string => href?.startsWith("/jobs/") ?? false);
    expect(new Set(jobHrefs).size).toBe(15);
    expect(
      within(roles).getAllByRole("link", {
        name: "Certified Nursing Assistant",
      }),
    ).toHaveLength(2);
    // No history to place them by, so no field is drawn.
    expect(within(roles).queryByRole("slider")).not.toBeInTheDocument();
  });
});
