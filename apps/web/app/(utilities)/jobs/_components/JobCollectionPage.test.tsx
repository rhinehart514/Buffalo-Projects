import { render as renderPage, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { isStale, JobCollectionPage, PAGE_ROWS } from "./JobCollectionPage";

import type { DaysListed } from "@/jobs/history/listingTenure";
import type { BuffaloNowJob, BuffaloNowProjection } from "@/queries/buffaloNow";
import { getJobCollectionProjection } from "@/queries/jobCollections";

/** The grid keeps its sort in the address, so the page renders under nuqs. */
function render(page: ReactElement) {
  return renderPage(page, { wrapper: NuqsTestingAdapter });
}

/** A folded row is hidden, so it has no accessible name to query by. */
function foldedRow(label: string): HTMLElement {
  const row = screen
    .getAllByRole("row", { hidden: true })
    .find((element) => element.getAttribute("aria-label") === label);
  if (!row) {
    throw new Error(`No row labelled ${label}`);
  }
  return row;
}

const structuredDataSchema = z.object({
  "@graph": z.array(
    z.object({
      "@type": z.string(),
      numberOfItems: z.number().optional(),
    }),
  ),
});

const itemListSchema = z.object({
  "@graph": z.tuple([
    z.unknown(),
    z.object({ itemListElement: z.array(z.object({ url: z.string() })) }),
  ]),
});

// A handful of openings is enough to exercise every section of the page. The
// real snapshot (1,000+ Buffalo rows) made each accessible-role query walk a
// huge jsdom tree; snapshot-backed derivation is covered in
// src/queries/jobCollections.test.ts.
const CHECKED_AT = "2026-10-01T12:00:00.000Z";

const baseJob = {
  description: null,
  organizationId: "org",
  location: "Buffalo, NY",
  city: "Buffalo",
  pay: null,
  deadline: null,
  applicationUrl: null,
  sourceUrl: null,
  checkedAt: CHECKED_AT,
  image: null,
  locationPath: "/jobs/location/buffalo",
} satisfies Partial<BuffaloNowJob>;

const JOBS: readonly BuffaloNowJob[] = [
  {
    ...baseJob,
    id: "acme-engineer",
    title: "Software Engineer",
    employer: "Acme Robotics",
    pay: "$90,000 - $120,000",
    applicationUrl: "https://example.com/acme/apply",
    sourceId: "acme",
    sourceName: "Acme Robotics",
    detailPath: "/jobs/acme-engineer",
    employerPath: "/jobs/employer/acme-robotics",
    sector: "technology",
    sectorPath: "/jobs/sector/technology",
  },
  {
    ...baseJob,
    id: "acme-technician",
    title: "Manufacturing Technician",
    employer: "Acme Robotics",
    sourceId: "acme",
    sourceName: "Acme Robotics",
    detailPath: "/jobs/acme-technician",
    employerPath: "/jobs/employer/acme-robotics",
    sector: "manufacturing",
    sectorPath: "/jobs/sector/manufacturing",
  },
  {
    ...baseJob,
    id: "lakeside-analyst",
    title: "Data Analyst",
    employer: "Lakeside Health",
    sourceId: "lakeside",
    sourceName: "Lakeside Health",
    detailPath: "/jobs/lakeside-analyst",
    employerPath: "/jobs/employer/lakeside-health",
    sector: "healthcare",
    sectorPath: "/jobs/sector/healthcare",
  },
  {
    ...baseJob,
    id: "north-welder",
    title: "Welder",
    employer: "North Fabrication",
    location: "Tonawanda, NY",
    city: "Tonawanda",
    locationPath: "/jobs/location/tonawanda",
    sourceId: "north",
    sourceName: "North Fabrication",
    detailPath: "/jobs/north-welder",
    employerPath: "/jobs/employer/north-fabrication",
    sector: "manufacturing",
    sectorPath: "/jobs/sector/manufacturing",
  },
];

const BUFFALO_NOW: BuffaloNowProjection = {
  contractVersion: "1.0.0",
  id: "public.buffalo-now",
  kind: "buffalo-now",
  version: "1.0.0",
  generatedAt: CHECKED_AT,
  scope: { kind: "public" },
  evidence: ["acme", "lakeside", "north"].map((sourceId) => ({
    sourceId,
    observedAt: CHECKED_AT,
  })),
  data: {
    asOf: CHECKED_AT.slice(0, 10),
    activeDomains: ["jobs", "events"],
    counts: { currentOpenings: JOBS.length, upcomingEvents: 0 },
    jobs: JOBS,
    events: [],
    jobsEvidence: { status: "current", checkedAt: CHECKED_AT },
  },
};

describe("JobCollectionPage", () => {
  it("turns a current collection into a fact-rich, connected search page", () => {
    const projection = getJobCollectionProjection(
      "location",
      "buffalo",
      BUFFALO_NOW,
    );
    expect(projection).not.toBeNull();
    if (!projection) {
      throw new Error("Expected the Buffalo collection projection");
    }
    const collection = projection.data.collection;
    expect(projection.data.jobs).toHaveLength(3);

    const { container } = render(
      <JobCollectionPage
        title={`Jobs in ${collection.label}`}
        description={`Current openings in ${collection.label}.`}
        projection={projection}
        canonicalPath={`/jobs/location/${collection.slug}`}
      />,
    );

    // The header counts once; no rail says it again.
    expect(container.querySelector("header")).toHaveTextContent(
      "3 current openings · 2 employers · 1 with pay",
    );
    expect(container.querySelector("aside")).toBeNull();
    expect(
      screen.getByRole("navigation", { name: "Employers hiring here" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Jobs" })).toHaveAttribute(
      "href",
      "/jobs",
    );
    expect(
      screen.getByRole("link", { name: /^Acme Robotics\s*2$/ }),
    ).toHaveAttribute("href", "/jobs/employer/acme-robotics");

    const structuredData = structuredDataSchema.parse(
      JSON.parse(
        container.querySelector('script[type="application/ld+json"]')
          ?.textContent ?? "{}",
      ),
    );
    expect(structuredData["@graph"].map((entry) => entry["@type"])).toEqual([
      "BreadcrumbList",
      "ItemList",
    ]);
    expect(structuredData["@graph"][1]?.numberOfItems).toBe(
      projection.data.jobs.length,
    );
  });

  it("shows the employer's logo in its cell when we hold one, else an empty slot", () => {
    const projection = getJobCollectionProjection("location", "buffalo", {
      ...BUFFALO_NOW,
      data: {
        ...BUFFALO_NOW.data,
        jobs: JOBS.map((job, index) =>
          index === 0 ? { ...job, employer: "Tapecon" } : job,
        ),
      },
    });
    if (!projection) {
      throw new Error("Expected the Buffalo collection projection");
    }
    render(
      <JobCollectionPage
        title="Jobs in Buffalo"
        description="Current openings in Buffalo."
        projection={projection}
        canonicalPath="/jobs/location/buffalo"
      />,
    );
    const tapecon = screen.getByRole("row", {
      name: "Software Engineer at Tapecon",
    });
    expect(
      tapecon.querySelector('[data-col="employer"] img[alt="Tapecon"]'),
    ).toHaveAttribute("src", "/jobs/brands/tapecon-mark.png");
    const lakeside = screen.getByRole("row", {
      name: "Data Analyst at Lakeside Health",
    });
    expect(lakeside.querySelector('[data-col="employer"] img')).toBeNull();
    const slot = lakeside.querySelector(
      '[data-col="employer"] [data-slot="mark"]',
    );
    expect(slot).toHaveAttribute("data-empty", "");
    expect(slot?.textContent).toBe("");
  });

  it("folds one employer's same role at several stores into one row, a store a row under it", () => {
    const store = {
      ...baseJob,
      employer: "Fixture Markets",
      sourceId: "fixture",
      sourceName: "Fixture Markets",
      employerPath: "/jobs/employer/fixture-markets",
      sector: "retail",
      sectorPath: "/jobs/sector/retail",
      pay: "$16 an hour",
      alwaysHiring: false,
    } satisfies Partial<BuffaloNowJob>;
    const jobs: BuffaloNowJob[] = [
      {
        ...store,
        id: "s-108",
        title: "Store Associate #18 Orchard Park",
        city: "Orchard Park",
        location: "Orchard Park, NY",
        detailPath: "/jobs/s-108",
      },
      {
        ...store,
        id: "s-33",
        title: "Store Associate #33 Niagara St",
        detailPath: "/jobs/s-33",
      },
      {
        ...store,
        id: "s-76",
        title: "Store Associate #76 Seneca St.",
        detailPath: "/jobs/s-76",
      },
      {
        ...store,
        id: "cake",
        title: "Cake Decorator Store #24",
        city: "Amherst",
        location: "Amherst, NY",
        detailPath: "/jobs/cake",
      },
    ];
    const projection = getJobCollectionProjection(
      "employer",
      "fixture-markets",
      { ...BUFFALO_NOW, data: { ...BUFFALO_NOW.data, jobs } },
    );
    if (!projection) {
      throw new Error("Expected the Fixture collection projection");
    }
    render(
      <JobCollectionPage
        title="Fixture Markets jobs"
        description="Openings."
        projection={projection}
        canonicalPath="/jobs/employer/fixture-markets"
      />,
    );
    const table = screen.getByRole("table", { name: "Fixture Markets jobs" });
    expect(table).toHaveTextContent("3 locations");
    expect(table).toHaveTextContent("2 towns");
    // One role posted once keeps its own title and row.
    expect(table).toHaveTextContent("Cake Decorator Store #24");
    // Each store keeps its own page, named by the store.
    expect(
      screen.getByRole("link", { name: "#33 Niagara St", hidden: true }),
    ).toHaveAttribute("href", "/jobs/s-33");
    expect(
      foldedRow(
        "Store Associate #18 Orchard Park at Fixture Markets, Orchard Park",
      ),
    ).toHaveTextContent("$16/hr");
  });

  it("names an opening by when it was posted, not its town twice, when a town has several", () => {
    const nurse = {
      ...baseJob,
      title: "Home Health Nurse",
      employer: "Lakeside Health",
      sourceId: "lakeside",
      sourceName: "Lakeside Health",
      employerPath: "/jobs/employer/lakeside-health",
      sector: "healthcare",
      sectorPath: "/jobs/sector/healthcare",
      alwaysHiring: false,
      city: "Cheektowaga",
      location: "Cheektowaga, NY",
    } satisfies Partial<BuffaloNowJob>;
    const jobs: BuffaloNowJob[] = [
      {
        ...nurse,
        id: "h1",
        detailPath: "/jobs/h1",
        postedAt: "2026-08-26T12:00:00Z",
      },
      {
        ...nurse,
        id: "h2",
        detailPath: "/jobs/h2",
        postedAt: "2026-10-05T12:00:00Z",
      },
      {
        ...nurse,
        id: "h3",
        detailPath: "/jobs/h3",
        postedAt: "2026-10-01T12:00:00Z",
        city: "Jamestown",
        location: "Jamestown, NY",
      },
    ];
    const projection = getJobCollectionProjection(
      "employer",
      "lakeside-health",
      { ...BUFFALO_NOW, data: { ...BUFFALO_NOW.data, jobs } },
    );
    if (!projection) {
      throw new Error("Expected the Lakeside collection projection");
    }
    render(
      <JobCollectionPage
        title="Lakeside Health jobs"
        description="Openings."
        projection={projection}
        canonicalPath="/jobs/employer/lakeside-health"
      />,
    );
    const table = screen.getByRole("table", { name: "Lakeside Health jobs" });
    expect(table).toHaveTextContent("2 towns");
    // Cheektowaga's two openings, newest first, then Jamestown's one.
    const posted = screen
      .getAllByRole("link", { name: /^Posted /u, hidden: true })
      .map((link) => link.textContent);
    expect(posted).toEqual([
      "Posted October 5",
      "Posted August 26",
      "Posted October 1",
    ]);
  });

  it("groups identical requisitions, puts always-hiring roles last in the same rows, and counts apply clicks", () => {
    const nurse = {
      ...baseJob,
      title: "General Duty Nurse",
      employer: "Lakeside Health",
      sourceId: "lakeside",
      sourceName: "Lakeside Health",
      employerPath: "/jobs/employer/lakeside-health",
      sector: "healthcare",
      sectorPath: "/jobs/sector/healthcare",
      alwaysHiring: false,
    } satisfies Partial<BuffaloNowJob>;
    const jobs: BuffaloNowJob[] = [
      {
        ...nurse,
        id: "nurse-1",
        detailPath: "/jobs/nurse-1",
        postedAt: "2026-10-02T12:00:00Z",
        applicationUrl: "https://lakeside.example/apply/1",
        sourceConfirmation: {
          state: "current",
          at: CHECKED_AT,
          sourceName: "Lakeside Health",
          sourceIsEmployer: true,
          sourceUrl: "https://lakeside.example/jobs",
        },
      },
      {
        ...nurse,
        id: "nurse-2",
        detailPath: "/jobs/nurse-2",
        postedAt: "2026-10-05T12:00:00Z",
        pay: "$40 an hour",
      },
      {
        ...nurse,
        id: "pool",
        title: "Lecturer Pool",
        detailPath: "/jobs/pool",
        postedAt: "2025-09-01T00:00:00Z",
        alwaysHiring: true,
      },
    ];
    const projection = getJobCollectionProjection(
      "employer",
      "lakeside-health",
      {
        ...BUFFALO_NOW,
        data: { ...BUFFALO_NOW.data, jobs },
      },
    );
    if (!projection) {
      throw new Error("Expected the Lakeside collection projection");
    }
    const { container } = render(
      <JobCollectionPage
        title="Lakeside Health jobs"
        description="Openings."
        projection={projection}
        canonicalPath="/jobs/employer/lakeside-health"
      />,
    );

    const fresh = screen.getByRole("table", { name: "Lakeside Health jobs" });
    expect(fresh).toHaveTextContent("General Duty Nurse2 openings");
    const pool = screen.getByRole("row", {
      name: "Lecturer Pool at Lakeside Health",
    });
    expect(pool).toHaveTextContent("Always hiring");
    expect(within(fresh).getAllByRole("row").at(-1)).toBe(pool);
    expect(
      screen.getByRole("link", {
        name: "Opening posted October 2",
        hidden: true,
      }),
    ).toHaveAttribute("href", "/jobs/nurse-1");
    expect(
      screen.getByRole("link", {
        name: "Opening posted October 5",
        hidden: true,
      }),
    ).toHaveAttribute("href", "/jobs/nurse-2");
    // One opening posted pay and one didn't: the shared row gives the posted
    // pay and how many posted it, never spreading it to the other.
    expect(fresh).toHaveTextContent("$40/hr (1 of 2)");
    const older = foldedRow("General Duty Nurse at Lakeside Health, opening 2");
    expect(older).toHaveTextContent("No pay listed");
    // The row says when it was posted; a fresh opening carries no mark, only a
    // stale one does.
    expect(older).toHaveTextContent("Oct 2");
    expect(older.querySelector('[data-slot="freshness"]')).toBeNull();
    expect(
      foldedRow("General Duty Nurse at Lakeside Health, opening 1"),
    ).toHaveTextContent("$40/hr");

    const apply = screen.getByRole("link", {
      name: "Apply ↗",
      hidden: true,
    });
    expect(apply).toHaveAttribute("href", "/go/job/nurse-1");
    expect(apply).toHaveAttribute(
      "data-outbound-url",
      "https://lakeside.example/apply/1",
    );

    const itemList = itemListSchema.parse(
      JSON.parse(
        container.querySelector('script[type="application/ld+json"]')
          ?.textContent ?? "{}",
      ),
    )["@graph"][1];
    expect(itemList.itemListElement.map((item) => item.url)).toEqual([
      "https://buffaloprojects.com/jobs/nurse-2",
      "https://buffaloprojects.com/jobs/nurse-1",
      "https://buffaloprojects.com/jobs/pool",
    ]);
  });

  it("shows an employer's median days listed with its sample, and hides it without one", () => {
    const projection = getJobCollectionProjection(
      "employer",
      "acme-robotics",
      BUFFALO_NOW,
    );
    if (!projection) {
      throw new Error("Expected the Acme collection projection");
    }
    const page = (daysListed: DaysListed | null) => (
      <JobCollectionPage
        title="Jobs at Acme Robotics"
        description="Current openings attributed to Acme Robotics."
        projection={projection}
        canonicalPath="/jobs/employer/acme-robotics"
        daysListed={daysListed}
      />
    );

    const { rerender } = render(
      page({ days: 12, postings: 31, since: "2026-08-10" }),
    );
    const section = screen.getByRole("region", {
      name: "How long postings stay up",
    });
    expect(section).toHaveTextContent("Median days listed12");
    expect(section).toHaveTextContent(
      /Across 31 postings that came down since August 10, 2026/,
    );

    rerender(page(null));
    expect(
      screen.queryByRole("region", { name: "How long postings stay up" }),
    ).not.toBeInTheDocument();
  });

  it("shows a large hub a page at a time, until every opening has been a row", () => {
    const many: BuffaloNowJob[] = Array.from({ length: 400 }, (_, index) => ({
      ...JOBS[0]!,
      id: `opening-${index}`,
      // Distinct titles, so no two openings share a requisition card.
      title: `Role ${String(index).padStart(3, "0")}`,
      detailPath: `/jobs/opening-${index}`,
      postedAt: `2026-09-${String((index % 28) + 1).padStart(2, "0")}T12:00:00Z`,
      alwaysHiring: false,
    }));
    const projection = getJobCollectionProjection("location", "buffalo", {
      ...BUFFALO_NOW,
      data: { ...BUFFALO_NOW.data, jobs: many },
    });
    if (!projection) {
      throw new Error("Expected the Buffalo collection projection");
    }
    const view = (page?: number) => (
      <JobCollectionPage
        title="Jobs in Buffalo"
        description="Openings."
        projection={projection}
        canonicalPath="/jobs/location/buffalo"
        page={page}
      />
    );
    const { container, rerender } = render(view());

    // The counts lead the page, straight under the heading.
    expect(container.querySelector("header")).toHaveTextContent(
      "400 current openings",
    );
    const rows = () =>
      [
        ...container.querySelectorAll("tbody tr td a[href^='/jobs/opening-']"),
      ].map((link) => link.getAttribute("href"));
    expect(rows()).toHaveLength(PAGE_ROWS);
    expect(container).toHaveTextContent("1–40 of 400 openings");
    expect(screen.getByRole("link", { name: "Show more" })).toHaveAttribute(
      "href",
      "/jobs/location/buffalo?page=2",
    );
    // The next openings stay in the HTML as links, folded closed.
    const fold = container.querySelector("details");
    expect(fold).not.toHaveAttribute("open");
    expect(fold?.querySelectorAll("a")).toHaveLength(100);

    const structuredData = structuredDataSchema.parse(
      JSON.parse(
        container.querySelector('script[type="application/ld+json"]')
          ?.textContent ?? "{}",
      ),
    );
    expect(structuredData["@graph"][1]?.numberOfItems).toBe(400);
    expect(
      itemListSchema.parse(
        JSON.parse(
          container.querySelector('script[type="application/ld+json"]')
            ?.textContent ?? "{}",
        ),
      )["@graph"][1].itemListElement,
    ).toHaveLength(50);

    // Show more adds rows under the ones there; page 6 starts over, and by
    // the last page every opening has been a row once.
    rerender(view(2));
    expect(rows()).toHaveLength(2 * PAGE_ROWS);
    rerender(view(5));
    const upToFive = rows();
    expect(screen.getByRole("link", { name: "Next page" })).toBeVisible();
    rerender(view(99));
    expect(container).toHaveTextContent("201–400 of 400 openings");
    expect(screen.queryByRole("link", { name: "Show more" })).toBeNull();
    expect(new Set([...upToFive, ...rows()]).size).toBe(400);
  });

  it("links every opening on a role page, so each posting keeps one hub link", () => {
    const many: BuffaloNowJob[] = Array.from({ length: 300 }, (_, index) => ({
      ...JOBS[0]!,
      id: `opening-${index}`,
      title: `Role ${String(index).padStart(3, "0")}`,
      detailPath: `/jobs/opening-${index}`,
      alwaysHiring: false,
    }));
    const location = getJobCollectionProjection("location", "buffalo", {
      ...BUFFALO_NOW,
      data: { ...BUFFALO_NOW.data, jobs: many },
    });
    if (!location) {
      throw new Error("Expected the Buffalo collection projection");
    }
    const projection = {
      ...location,
      data: {
        ...location.data,
        collection: { ...location.data.collection, kind: "role" as const },
      },
    };
    const { container } = render(
      <JobCollectionPage
        title="Nurse jobs"
        description="Openings."
        projection={projection}
        canonicalPath="/jobs/role/registered-nurses"
      />,
    );
    const jobLinks = container.querySelectorAll(
      'section a[href^="/jobs/opening-"]',
    );
    expect(
      new Set([...jobLinks].map((link) => link.getAttribute("href"))).size,
    ).toBe(300);
  });
});

describe("isStale", () => {
  const at = "2026-10-05T11:00:00Z";
  const job = (state: "current" | "last") => ({
    sourceConfirmation: {
      state,
      at,
      sourceName: "Lakeside Health",
      sourceIsEmployer: true,
      sourceUrl: "https://lakeside.example/jobs",
    },
  });
  const hoursAfter = (hours: number) => Date.parse(at) + hours * 3_600_000;

  it("marks a job only when nothing has confirmed it for longer than a refresh may take", () => {
    expect(isStale(job("last"), hoursAfter(35))).toBe(false);
    expect(isStale(job("last"), hoursAfter(37))).toBe(true);
    expect(isStale(job("current"), hoursAfter(37))).toBe(false);
    expect(isStale({ sourceConfirmation: null }, hoursAfter(37))).toBe(false);
  });
});
