import "@/test/pinJobsSnapshotClock";

import { render as renderInPage, screen, within } from "@testing-library/react";
import { NuqsTestingAdapter } from "nuqs/adapters/testing";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LocationJobsPage, {
  generateMetadata as locationMetadata,
} from "../location/[location]/page";
import PartTimeTownJobsPage, {
  generateMetadata as partTimeTownMetadata,
} from "../part-time/[town]/page";
import PartTimeJobsPage from "../part-time/page";

import FullTimeTownJobsPage, {
  generateMetadata as fullTimeMetadata,
} from "../full-time/[town]/page";
import TechJobsPage from "../tech/page";
import RemoteJobsPage from "../remote/page";
import NoDegreeJobsPage from "../no-degree/page";
import InternshipsPage from "../internships/page";
import { facetMetadata } from "./FacetJobsPage";

import { getJobCollectionProjection } from "@/queries/jobCollections";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import { z } from "zod";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import {
  listPartTimeTowns,
  getJobFacetPage,
  listIndexableJobFacetPages,
  jobFacetAnswers,
} from "@/queries/jobFacets";

/** The jobs grid keeps its sort in the address, so pages render under nuqs. */
function render(page: ReactElement) {
  return renderInPage(page, { wrapper: NuqsTestingAdapter });
}

const readAt = new Date(
  Date.parse(PUBLISHED_JOBS_SNAPSHOT.generatedAt) + 3_600_000,
);
const projection = getBuffaloNowProjection(
  readAt.toISOString().slice(0, 10),
  readAt.toISOString(),
);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(readAt);
});
afterEach(() => vi.useRealTimers());
const town = listPartTimeTowns(projection).find((entry) => entry.indexable)!;

describe("part-time and town job pages", () => {
  it("renders a part-time town page that links up to its town", async () => {
    render(
      await PartTimeTownJobsPage({
        params: Promise.resolve({ town: town.slug }),
      }),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: /^Part-time jobs in / }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: `All jobs in ${town.label}` }),
    ).toHaveProperty(
      "href",
      expect.stringContaining(`/jobs/location/${town.slug}`),
    );
    const metadata = await partTimeTownMetadata({
      params: Promise.resolve({ town: town.slug }),
    });
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.alternates?.canonical).toBe(
      `https://buffaloprojects.com/jobs/part-time/${town.slug}`,
    );
  });

  it("links the town page down to its part-time page and to every other town", async () => {
    render(
      await LocationJobsPage({
        params: Promise.resolve({ location: town.slug }),
      }),
    );
    const hiring = screen.getByRole("navigation", {
      name: `Hiring in ${town.label}`,
    });
    expect(
      within(hiring).getByRole("link", {
        name: new RegExp(`^Part-time jobs in ${town.label}`, "u"),
      }),
    ).toHaveProperty(
      "href",
      expect.stringContaining(`/jobs/part-time/${town.slug}`),
    );
    const others = screen.getByRole("navigation", {
      name: "Jobs in other towns",
    });
    expect(within(others).getAllByRole("link").length).toBeGreaterThan(8);
    const metadata = await locationMetadata({
      params: Promise.resolve({ location: town.slug }),
    });
    expect(metadata.title).toMatchObject({
      absolute: expect.stringMatching(
        new RegExp(`^Jobs in ${town.label}`, "u"),
      ),
    });
  });

  it("renders the Buffalo-wide part-time page with its answers", () => {
    render(PartTimeJobsPage());
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Part-time jobs in Buffalo and Western New York",
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Who is hiring part-time in Buffalo and Western New York?",
      ),
    ).toBeTruthy();
  });
});

const graphSchema = z.object({
  "@graph": z.array(
    z.object({
      "@type": z.string(),
      numberOfItems: z.number().optional(),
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

describe("head hub rendering and metadata", () => {
  it.each([
    ["tech", TechJobsPage],
    ["remote", RemoteJobsPage],
    ["no-degree", NoDegreeJobsPage],
    ["internships", InternshipsPage],
  ] as const)(
    "renders %s with dated counts, employer links and matching FAQ data",
    (facet, Page) => {
      const { container } = render(Page());
      // Read directly: a hub thin on openings (internships, once seniority
      // decisions are held back) still renders, just out of search.
      const page = getJobFacetPage(facet, projection)!;
      expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
      expect(
        screen.getByText(/postings? (?:is|are) dated in the last 7 days/u),
      ).toBeInTheDocument();
      const employers = screen.getByRole("navigation", {
        name: "Employers with the most openings",
      });
      expect(
        within(employers)
          .getAllByRole("link")
          .every((link) =>
            link.getAttribute("href")?.startsWith("/jobs/employer/"),
          ),
      ).toBe(true);
      const graph = graphSchema.parse(
        JSON.parse(
          container.querySelector('script[type="application/ld+json"]')!
            .textContent!,
        ),
      )["@graph"];
      expect(
        graph.find((entry) => entry["@type"] === "ItemList")?.numberOfItems,
      ).toBe(page.projection.data.jobs.length);
      expect(graph.some((entry) => entry["@type"] === "BreadcrumbList")).toBe(
        true,
      );
      const faq = graph.find(
        (entry) => entry["@type"] === "FAQPage",
      )!.mainEntity!;
      expect(
        faq.map((entry) => ({
          question: entry.name,
          answer: entry.acceptedAnswer.text,
        })),
      ).toEqual(jobFacetAnswers(page));
      for (const answer of faq) {
        expect(screen.getByText(answer.name)).toBeInTheDocument();
        expect(
          screen.getByText(answer.acceptedAnswer.text),
        ).toBeInTheDocument();
      }
    },
  );

  it.each(["amherst", "getzville"])(
    "renders the %s full-time pilot with a canonical and town breadcrumb",
    async (townSlug) => {
      const { container } = render(
        await FullTimeTownJobsPage({
          params: Promise.resolve({ town: townSlug }),
        }),
      );
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        /^Full-time jobs in /u,
      );
      expect(
        screen.getByRole("link", { name: /^All jobs in /u }),
      ).toHaveAttribute("href", `/jobs/location/${townSlug}`);
      const metadata = await fullTimeMetadata({
        params: Promise.resolve({ town: townSlug }),
      });
      expect(metadata.alternates?.canonical).toBe(
        `https://buffaloprojects.com/jobs/full-time/${townSlug}`,
      );
      expect(
        container.querySelector('script[type="application/ld+json"]'),
      ).toHaveTextContent("BreadcrumbList");
    },
  );

  it("keeps all indexed facet metadata unique and within search snippet limits", () => {
    const pages = listIndexableJobFacetPages(projection);
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    const titleSchema = z.object({ absolute: z.string() });
    for (const page of pages) {
      const metadata = facetMetadata(page);
      const title = titleSchema.parse(metadata.title).absolute;
      expect(title.length).toBeLessThanOrEqual(60);
      expect(metadata.description!.length).toBeLessThanOrEqual(160);
      expect(metadata.robots).toEqual({ index: true, follow: true });
      titles.add(title);
      descriptions.add(metadata.description!);
    }
    expect(titles.size).toBe(pages.length);
    expect(descriptions.size).toBe(pages.length);
  });
});

describe("priority town routes", () => {
  it.each([
    "amherst",
    "getzville",
    "kenmore",
    "buffalo",
    "cheektowaga",
    "williamsville",
    "tonawanda",
    "orchard-park",
    "niagara-falls",
  ])(
    "renders %s with local counts and a unique bounded snippet",
    async (location) => {
      const page = getJobCollectionProjection(
        "location",
        location,
        projection,
      )!;
      const { container } = render(
        await LocationJobsPage({ params: Promise.resolve({ location }) }),
      );
      expect(container.querySelector("h1")).toHaveTextContent(
        `Jobs in ${page.data.collection.label}`,
      );
      expect(container.querySelector("header")).toHaveTextContent(
        `${page.data.jobs.length.toLocaleString("en-US")} current opening`,
      );
      const metadata = await locationMetadata({
        params: Promise.resolve({ location }),
      });
      const title = z
        .object({ absolute: z.string() })
        .parse(metadata.title).absolute;
      expect(title.length).toBeLessThanOrEqual(60);
      expect(metadata.description!.length).toBeLessThanOrEqual(160);
      expect(metadata.description).toContain(page.data.collection.label);
      expect(metadata.alternates?.canonical).toBe(
        `https://buffaloprojects.com/jobs/location/${location}`,
      );
    },
  );
});
