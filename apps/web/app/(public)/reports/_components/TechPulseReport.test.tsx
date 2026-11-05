import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { TechPulseReport, techPulseMetadata } from "./TechPulseReport";

import type { JobHistory, JobHistoryRecord } from "@/changes/jobHistory";
import { ONET_ATTRIBUTION } from "@/jobs/occupations";
import { TECH_PULSE_EDITIONS } from "@/reports/techPulseEditions";
import { buildTechPulseEdition } from "@/reports/techPulse";

const structuredDataSchema = z.object({
  "@graph": z.array(
    z.looseObject({
      "@type": z.string(),
      distribution: z.object({ contentUrl: z.string() }).optional(),
      license: z.string().optional(),
    }),
  ),
});

function structuredData(container: HTMLElement) {
  return structuredDataSchema.parse(
    JSON.parse(
      container.querySelector('script[type="application/ld+json"]')
        ?.textContent ?? "{}",
    ),
  );
}

const BASELINE = TECH_PULSE_EDITIONS.find(
  (edition) => edition.edition === "2026-09",
)!;

function record(
  listedAt: string,
  removedAt: string | null,
  overrides: Partial<JobHistoryRecord> = {},
): JobHistoryRecord {
  return {
    sourceId: "acme",
    employer: "Acme Corp",
    canonicalEmployer: "acme",
    title: "Engineer",
    regional: true,
    sector: "technology",
    workMode: "hybrid",
    seniority: "entry",
    degree: null,
    occupation: { code: "15-1252.00", title: "Software Developers" },
    pay: { min: 90_000, max: 110_000, period: "year", currency: "USD" },
    intervals: [{ listedAt, removedAt }],
    ...overrides,
  };
}

const SEP = "2026-09-28T15:00:00.000Z";
const OCT = "2026-10-15T15:00:00.000Z";
const END = "2026-10-31T15:00:00.000Z";
const history: JobHistory = {
  updatedAt: END,
  snapshots: [SEP, OCT, END],
  jobs: Object.fromEntries(
    Array.from({ length: 6 }, (_, index) => [
      `acme:${index}`,
      record(index < 3 ? SEP : OCT, index === 0 ? END : null),
    ]),
  ),
};
const OCTOBER = buildTechPulseEdition(history, {
  edition: "2026-10",
  publishedOn: "2026-11-03",
  rebuiltOn: "2026-11-03",
  sourceCommit: "abc1234567",
});

describe("TechPulseReport", () => {
  it("publishes the baseline honestly before occupations are coded", () => {
    const { container } = render(
      <TechPulseReport edition={BASELINE} editions={TECH_PULSE_EDITIONS} />,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "WNY Tech Hiring Pulse" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Why this edition has no movement" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/frozen before postings were coded to occupations/),
    ).toBeInTheDocument();
    expect(screen.getByText(/not the whole regional job market/)).toBeVisible();
    expect(screen.getByText(ONET_ATTRIBUTION, { exact: false })).toBeVisible();
    expect(screen.getByText("15-1252")).toBeInTheDocument();
    expect(screen.queryByText("Pending")).not.toBeInTheDocument();
    expect(
      screen.queryByText("tech share of coded postings"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("all postings")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Download the tables as CSV" }),
    ).toHaveAttribute("href", "/reports/tech-hiring-pulse-2026-09.csv");
    expect(
      screen.getByRole("link", { name: "entry-level IT openings" }),
    ).toHaveAttribute("href", "/jobs/entry-level-it");

    const graph = structuredData(container)["@graph"];
    expect(graph.map((node) => node["@type"])).toEqual([
      "Article",
      "Dataset",
      "BreadcrumbList",
    ]);
    expect(graph[1]?.distribution?.contentUrl).toBe(
      "https://buffaloprojects.com/reports/tech-hiring-pulse-2026-09.csv",
    );
    expect(graph[1]?.license).toBe(
      "https://creativecommons.org/licenses/by/4.0/",
    );
  });

  it("reports a month's tech movement, occupations, and pay", () => {
    render(
      <TechPulseReport
        edition={OCTOBER}
        editions={[OCTOBER, ...TECH_PULSE_EDITIONS]}
      />,
    );

    const movement = screen.getByRole("table", {
      name: "New and closed postings this month",
    });
    expect(
      within(movement).getByRole("row", { name: /New postings 3 3/ }),
    ).toBeInTheDocument();
    expect(
      within(movement).getByRole("row", { name: /Closed postings 1 1/ }),
    ).toBeInTheDocument();

    const occupations = screen.getByRole("table", {
      name: "Most common tech occupations",
    });
    expect(
      within(occupations).getByRole("row", {
        name: "Software Developers 15-1252 6 100.0% $100,000",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Editions" }),
    ).toBeInTheDocument();
  });

  it("dates the pay correction on editions published before it, and only those", () => {
    const { unmount } = render(
      <TechPulseReport edition={BASELINE} editions={TECH_PULSE_EDITIONS} />,
    );
    const correction = screen.getByRole("complementary", {
      name: "Corrections",
    });
    expect(correction).toHaveTextContent(
      /^Correction, October 14, 2026: An earlier version of this report counted some salary estimates as employer-posted pay/,
    );
    expect(correction).not.toHaveTextContent(/43North|Floe/i);
    unmount();

    render(
      <TechPulseReport
        edition={OCTOBER}
        editions={[OCTOBER, ...TECH_PULSE_EDITIONS]}
      />,
    );
    expect(
      screen.queryByRole("complementary", { name: "Corrections" }),
    ).toBeNull();
  });

  it("canonicalizes every edition at its month URL", () => {
    expect(techPulseMetadata(BASELINE).alternates?.canonical).toBe(
      "https://buffaloprojects.com/reports/tech-hiring-pulse/2026-09",
    );
  });
});
