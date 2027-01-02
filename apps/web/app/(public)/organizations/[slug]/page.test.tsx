import { render, screen, within } from "@testing-library/react";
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
import {
  OrganizationPublicView,
  organizationFigures,
  organizationTownPhoto,
} from "./OrganizationPublicView";
import { createOrganizationPage, generateMetadata } from "./view";

import * as eventLoader from "@/events/readContext";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { bundledEventContext, bundledProjection } from "@/test/publishedReads";

const OrganizationPage = createOrganizationPage(async () => new Map());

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
  it("moves an employer with no Organization record to its jobs page", async () => {
    findPublicOrganization.mockResolvedValue({ found: false });
    const employerPath = "/jobs/employer/geico";
    const page = createOrganizationPage(
      async () => new Map(),
      (path) => (path === employerPath ? [{ employer: "GEICO" }] : []),
    );
    await expect(
      page({ params: Promise.resolve({ slug: "geico" }) }),
    ).rejects.toMatchObject({
      digest: expect.stringContaining(`;${employerPath};307;`),
    });
  });

  it("keeps a slug no employer or Organization explains a 404", async () => {
    findPublicOrganization.mockResolvedValue({ found: false });
    const page = createOrganizationPage(
      async () => new Map(),
      () => [],
    );
    await expect(
      page({
        params: Promise.resolve({ slug: "never-an-organization-here" }),
      }),
    ).rejects.toMatchObject({
      digest: expect.stringContaining("404"),
    });
  });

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
    // With no cover of its own, the event's day leads the row as a tile, and
    // the line under the name says the weekday, so the date is said once.
    expect(screen.getByText("Thursday · Buffalo, NY")).toBeInTheDocument();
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
    // An employer can start from the name, beside Follow.
    expect(
      screen.getByRole("link", { name: "Is this yours?" }),
    ).toHaveAttribute("href", "/organizations/test-organization/claim");
    // A visitor sees none of a team's controls.
    expect(screen.queryByText("Roles we read")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Add a role, event or program/u }),
    ).not.toBeInTheDocument();
  });

  it("gives a repeating event one line, with its later dates", async () => {
    const context = bundledEventContext();
    const [event] = context.events;
    const dates = ["2099-01-05", "2099-01-12"];
    const events = dates.map((date) => ({
      ...event!,
      id: `night-${date}`,
      startDate: date,
      occurrenceDates: [date],
      imagePath: "/events/night.jpg",
    }));
    const load = vi.spyOn(eventLoader, "readEventContext").mockResolvedValue({
      ...context,
      events,
      // Search keeps only the first date of a series.
      searchIndexedEvents: events.slice(0, 1),
    });
    findPublicOrganization.mockResolvedValue({
      found: true,
      projection: {
        ...projection,
        events: events.map(({ id, occurrenceDates }) => ({
          ...projection.events[0],
          recordId: id,
          href: `/events/${id}`,
          occurrenceDates,
        })),
      },
    });
    const { container } = render(
      await OrganizationPage({
        params: Promise.resolve({ slug: "test-organization" }),
      }),
    );
    expect(container.querySelectorAll('img[src*="night.jpg"]')).toHaveLength(1);
    expect(screen.getByText("Also Jan 12")).toBeVisible();
    const show = screen.getByText("Also Jan 12").closest("li")!;
    expect(within(show).getAllByRole("link")[0]!.getAttribute("href")).toMatch(
      /^\/events\/series\//u,
    );
    load.mockRestore();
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

  it("lists the funding programs it runs, each linking to its page here", () => {
    render(
      <OrganizationPublicView
        projection={projection}
        funding={[
          {
            id: "seed-loan",
            name: "Seed Loan",
            href: "/funding/seed-loan",
            kind: "Loan",
            when: "Rolling",
            award: "Up to $50,000.",
          },
        ]}
      />,
    );
    const section = screen.getByRole("region", {
      name: "Funding from Test Organization",
    });
    expect(
      within(section).getByRole("link", { name: "Seed Loan" }),
    ).toHaveAttribute("href", "/funding/seed-loan");
    expect(
      within(section).getByText("Loan · Rolling · Up to $50,000."),
    ).toBeInTheDocument();
  });

  it("has no funding section when it runs none", () => {
    render(<OrganizationPublicView projection={projection} />);
    expect(screen.queryByRole("region", { name: /Funding from/u })).toBeNull();
  });

  it("shows benchmarks only when there is enough evidence", () => {
    const { rerender } = render(
      <OrganizationPublicView
        projection={projection}
        benchmarks={{
          clashes: { shared: 1, total: 4, othersShare: 0.35 },
        }}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "How Test Organization compares" }),
    ).toBeInTheDocument();
    expect(screen.getByText("25%", { selector: "strong" })).toBeInTheDocument();

    rerender(
      <OrganizationPublicView
        projection={projection}
        benchmarks={{ clashes: null }}
      />,
    );
    expect(
      screen.queryByRole("heading", { name: /compares/ }),
    ).not.toBeInTheDocument();
  });

  it("is the employer's one page when it lists every opening it has", async () => {
    // The day the sample was read, before its openings go stale.
    const readAt = PUBLISHED_JOBS_SNAPSHOT.generatedAt;
    vi.useFakeTimers({ now: new Date(readAt), toFake: ["Date"] });
    const all = bundledProjection(readAt.slice(0, 10), readAt).data.jobs;
    const { employer, employerPath } = all.find(
      (job) => job.employer === "Tops Friendly Markets",
    )!;
    const own = all.filter((job) => job.employerPath === employerPath);
    const reference = (job: (typeof own)[number]) => ({
      ...projection.jobs[0],
      recordId: job.id,
      title: job.title,
      href: job.detailPath,
    });
    const show = async (jobs: readonly (typeof own)[number][]) => {
      findPublicOrganization.mockResolvedValue({
        found: true,
        projection: { ...projection, jobs: jobs.map(reference) },
      });
      return render(
        await OrganizationPage({
          params: Promise.resolve({ slug: "test-organization" }),
        }),
      );
    };

    const whole = await show(own);
    expect(screen.getByText(`Is ${employer} hiring?`)).toBeInTheDocument();
    expect(screen.getByText("Openings by store")).toBeInTheDocument();
    expect(whole.container.innerHTML).toContain('"FAQPage"');
    expect(whole.container.innerHTML).not.toContain(`href="${employerPath}"`);
    whole.unmount();

    // One opening short: the employer's own jobs page still says the rest.
    const short = await show(own.slice(1));
    expect(screen.queryByText(`Is ${employer} hiring?`)).toBeNull();
    expect(short.container.innerHTML).toContain(`href="${employerPath}"`);
    vi.useRealTimers();
  });

  it("uses the stable Organization URL in metadata", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "test-organization" }),
    });

    // Past 60 characters the site name goes, so the page's own words show.
    expect(metadata.title).toEqual({
      absolute: "Test Organization: 1 open job and 1 event | Buffalo Projects",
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
      absolute: "Test Organization | Buffalo Projects",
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
    // Without a logo nothing stands in for one: no letters.
    expect(screen.queryByText("TO")).toBeNull();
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
      name: "15 open roles.",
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

  it("puts its town's photo across the top with its mark on it", () => {
    const { container } = render(
      <OrganizationPublicView projection={projection} />,
    );
    const cover = container.querySelector("figure");
    expect(cover?.querySelector("img")).toHaveAttribute(
      "src",
      "/places/buffalo.jpg",
    );
    expect(cover?.querySelector('[data-slot="mark"]')).not.toBeNull();
  });

  it("shows no cover when no listed place has a photo", () => {
    const { container } = render(
      <OrganizationPublicView
        projection={{
          ...projection,
          observedLocations: ["Remote", "Ithaca, NY"],
        }}
      />,
    );
    expect(container.querySelector("figure")).toBeNull();
    expect(container.querySelector('[data-slot="mark"]')).not.toBeNull();
  });

  it("finds the town photo from listed places only", () => {
    expect(organizationTownPhoto(["Amherst, NY; Lockport, NY"])?.src).toBe(
      "/places/lockport.jpg",
    );
    expect(organizationTownPhoto(["East Aurora, NY"])?.src).toBe(
      "/places/east-aurora.jpg",
    );
    expect(organizationTownPhoto([])).toBeNull();
  });

  it("says what is new this week once, from one count, where three sources used to disagree", () => {
    // The first-seen ledger says one role is new; the job history says two
    // opened, and two roles are under a week old. Only the ledger is said.
    const jobs = ["a", "b", "c"].map((id) => ({
      ...projection.jobs[0],
      recordId: id,
      title: `Role ${id}`,
      href: `/jobs/${id}`,
    }));
    const role = (id: string, days: number) => ({
      id,
      key: id,
      title: `Role ${id}`,
      href: `/jobs/${id}`,
      jobId: id,
      place: "Buffalo, NY",
      days,
      floor: false,
      returns: 0,
      pay: null,
      postedAt: null,
      applyHref: null,
      said: null,
    });
    const { container } = render(
      <OrganizationPublicView
        projection={{ ...projection, jobs }}
        newRecordIds={["a"]}
        changes={{
          asOf: "2026-09-02T12:00:00.000Z",
          week: {
            days: 7,
            from: "2026-08-27",
            to: "2026-09-02",
            opened: 2,
            reopened: 0,
            closed: 1,
          },
          month: null,
          activeDays: [],
          daysListed: null,
        }}
        openRoles={{
          organizationName: "Test Organization",
          organizationSlug: "test-organization",
          asOf: "2026-09-02T12:00:00.000Z",
          historyStart: "2026-06-01T12:00:00.000Z",
          closedMedian: null,
          roles: [role("a", 1), role("b", 3), role("c", 40)],
        }}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toMatch(/new this week1(?!\d)/u);
    expect(text).not.toMatch(/opened|up this week/u);
  });

  it("says open roles and new this week", () => {
    expect(organizationFigures({ openRoles: 4, newThisWeek: 1 })).toEqual([
      { value: "4", label: "open roles" },
      { value: "1", label: "new this week" },
    ]);
    // Nothing open, nothing to count beside the name.
    expect(organizationFigures({ openRoles: 0, newThisWeek: 0 })).toEqual([]);
  });
});
