import { render as renderInPage, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { JobCollectionPage } from "../../_components/JobCollectionPage";

import {
  EmployerHiring,
  employerPageTowns,
  OpeningsByStore,
} from "./EmployerHiring";

import type { BuffaloNowJob, BuffaloNowProjection } from "@/queries/buffaloNow";
import {
  employerHiringFacts,
  getEmployerLocationCollection,
  hiringAnswers,
  hiringFaqPage,
  storeBreakdown,
} from "@/queries/employerCareers";
import { getJobCollectionProjection } from "@/queries/jobCollections";

/** The jobs grid keeps its sort in the address, so pages render under nuqs. */
function render(page: ReactElement) {
  return renderInPage(page, { wrapper: NuqsTestingAdapter });
}

const CHECKED_AT = "2026-10-19T12:00:00.000Z";

const structuredDataSchema = z.object({
  "@graph": z.array(
    z.object({
      "@type": z.string(),
      itemListElement: z
        .array(
          z.object({
            name: z.string().optional(),
            item: z.string().optional(),
          }),
        )
        .optional(),
      mainEntity: z
        .array(
          z.object({
            name: z.string(),
            acceptedAnswer: z.object({ text: z.string() }),
          }),
        )
        .optional(),
    }),
  ),
});

function topsJob(
  id: string,
  title: string,
  city: string,
  pay: string | null,
  postedPay: BuffaloNowJob["postedPay"],
): BuffaloNowJob {
  return {
    id,
    title,
    description: null,
    employer: "Tops Friendly Markets",
    organizationId: "tops",
    location: `${city}, NY, US`,
    city,
    pay,
    postedPay,
    deadline: null,
    applicationUrl: `https://careers.northeastgrocery.com/Tops/job/${id}/`,
    sourceId: "tops",
    sourceUrl: "https://www.topsmarkets.com/hiring",
    sourceName: "Tops Friendly Markets",
    checkedAt: CHECKED_AT,
    detailPath: `/jobs/${id}`,
    image: null,
    employerPath: "/jobs/employer/tops-friendly-markets",
    locationPath: `/jobs/location/${city.toLowerCase()}`,
    sectorPath: "/jobs/sector/retail",
    sector: "retail",
    employmentType: "part_time",
  };
}

const JOBS: readonly BuffaloNowJob[] = [
  topsJob("a", "Store Associate #224 Maple Road", "Amherst", "$16.00 an hour", {
    min: 16,
    max: 16,
    period: "hour",
    currency: "USD",
  }),
  topsJob(
    "b",
    "Part Time Cake Decorators Clerk Store #224",
    "Amherst",
    "$16.00 an hour",
    { min: 16, max: 16, period: "hour", currency: "USD" },
  ),
  topsJob(
    "c",
    "Store Associate #42 University Plaza",
    "Amherst",
    "$16.50 an hour",
    { min: 16.5, max: 16.5, period: "hour", currency: "USD" },
  ),
  topsJob("d", "Staff Pharmacist", "Amherst", "$55.00–$72.00 an hour", {
    min: 55,
    max: 72,
    period: "hour",
    currency: "USD",
  }),
  topsJob("e", "Store Associate #76 Seneca St.", "Buffalo", null, null),
];

const BUFFALO_NOW: BuffaloNowProjection = {
  contractVersion: "1.0.0",
  id: "public.buffalo-now",
  kind: "buffalo-now",
  version: "1.0.0",
  generatedAt: CHECKED_AT,
  scope: { kind: "public" },
  evidence: [{ sourceId: "tops", observedAt: CHECKED_AT }],
  data: {
    asOf: CHECKED_AT.slice(0, 10),
    activeDomains: ["jobs", "events"],
    counts: { currentOpenings: JOBS.length, upcomingEvents: 0 },
    jobs: JOBS,
    events: [],
    jobsEvidence: { status: "current", checkedAt: CHECKED_AT },
  },
};

function graphOf(container: HTMLElement) {
  return structuredDataSchema.parse(
    JSON.parse(
      container.querySelector('script[type="application/ld+json"]')
        ?.textContent ?? "{}",
    ),
  )["@graph"];
}

describe("employer careers page", () => {
  it("answers hiring questions, links each town page and lists openings by store", () => {
    const projection = getJobCollectionProjection(
      "employer",
      "tops-friendly-markets",
      BUFFALO_NOW,
    )!;
    const facts = employerHiringFacts("tops-friendly-markets", projection);
    const answers = hiringAnswers(facts);
    const stores = storeBreakdown(projection.data.jobs)!;
    const { container } = render(
      <JobCollectionPage
        title="Tops Friendly Markets careers"
        description="Current openings."
        projection={projection}
        canonicalPath="/jobs/employer/tops-friendly-markets"
        more={
          <>
            <EmployerHiring
              facts={facts}
              answers={answers}
              towns={facts.towns}
              townsTitle="Tops Friendly Markets jobs by town"
            />
            <OpeningsByStore
              employer="Tops Friendly Markets"
              breakdown={stores}
            />
          </>
        }
        structuredData={[
          hiringFaqPage(
            answers,
            "https://buffaloprojects.com/jobs/employer/tops-friendly-markets",
          ),
        ]}
      />,
    );

    expect(
      screen.getByText("Is Tops Friendly Markets hiring?"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Buffalo Projects shows 5 current openings/u),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/hourly roles \$16\.00–\$72\.00 an hour/u),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Tops Friendly Markets careers page/u }),
    ).toHaveAttribute("href", "https://www.topsmarkets.com/hiring");
    const towns = screen.getByRole("navigation", {
      name: "Tops Friendly Markets jobs by town",
    });
    expect(
      within(towns).getByRole("link", { name: "Amherst" }),
    ).toHaveAttribute("href", "/jobs/employer/tops-friendly-markets/amherst");
    // One opening is too few for its own page.
    expect(within(towns).queryByRole("link", { name: "Buffalo" })).toBeNull();

    const byStore = screen.getByRole("region", { name: "Openings by store" });
    expect(
      within(byStore).getByText("Store #224 Maple Road"),
    ).toBeInTheDocument();
    expect(
      within(byStore).getByText(/1 more name no store/u),
    ).toBeInTheDocument();
    expect(
      within(byStore).getByRole("link", {
        name: "Part Time Cake Decorators Clerk Store #224",
      }),
    ).toHaveAttribute("href", "/jobs/b");

    const graph = graphOf(container);
    expect(graph.map((node) => node["@type"])).toEqual([
      "BreadcrumbList",
      "ItemList",
      "FAQPage",
    ]);
    // Every FAQ answer is text the page shows.
    for (const entry of graph[2]!.mainEntity!) {
      expect(screen.getByText(entry.acceptedAnswer.text)).toBeInTheDocument();
    }
  });

  it("puts an employer's town page under the employer in breadcrumbs and links back", () => {
    const found = getEmployerLocationCollection(
      "tops-friendly-markets",
      "amherst",
      BUFFALO_NOW,
    )!;
    expect(found.projection.data.collection.indexable).toBe(true);
    const facts = employerHiringFacts(
      "tops-friendly-markets",
      found.projection,
    );
    const answers = hiringAnswers(facts, found.town.place);
    const { container } = render(
      <JobCollectionPage
        title="Tops Friendly Markets jobs in Amherst, NY"
        description="Openings in Amherst."
        projection={found.projection}
        canonicalPath="/jobs/employer/tops-friendly-markets/amherst"
        trail={[
          {
            name: "Tops Friendly Markets careers",
            url: "https://buffaloprojects.com/jobs/employer/tops-friendly-markets",
          },
        ]}
        more={
          <EmployerHiring
            facts={facts}
            answers={answers}
            towns={[]}
            townsTitle="Other towns"
            links={[
              {
                href: "/jobs/employer/tops-friendly-markets",
                label: "All Tops Friendly Markets jobs",
              },
              { href: "/jobs/location/amherst", label: "All jobs in Amherst" },
            ]}
          />
        }
      />,
    );

    expect(
      screen.getByText("Is Tops Friendly Markets hiring in Amherst, NY?"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /All Tops Friendly Markets jobs/u }),
    ).toHaveAttribute("href", "/jobs/employer/tops-friendly-markets");
    expect(
      screen.getByRole("link", { name: /All jobs in Amherst/u }),
    ).toHaveAttribute("href", "/jobs/location/amherst");
    const breadcrumbs = graphOf(container)[0]!.itemListElement!;
    expect(breadcrumbs.map((step) => step.item)).toEqual([
      "https://buffaloprojects.com/jobs",
      "https://buffaloprojects.com/jobs/employer/tops-friendly-markets",
      "https://buffaloprojects.com/jobs/employer/tops-friendly-markets/amherst",
    ]);
  });

  it("links a lone town that has its own page, and hides one that doesn't", () => {
    const town = {
      slug: "buffalo",
      label: "Buffalo",
      count: 3,
      townPath: "/jobs/location/buffalo",
      employerTownPath: "/jobs/employer/motive/buffalo",
    };
    // Motive: three Buffalo openings, the rest remote with no town.
    expect(employerPageTowns([town])).toEqual([town]);
    expect(employerPageTowns([{ ...town, employerTownPath: null }])).toEqual(
      [],
    );
  });
});
