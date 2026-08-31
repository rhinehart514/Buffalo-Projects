import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { JobCollectionPage } from "./JobCollectionPage";

import { getBuffaloNowProjection } from "@/queries/buffaloNow";
import { getJobCollectionProjection } from "@/queries/jobCollections";

const structuredDataSchema = z.object({
  "@graph": z.array(
    z.object({
      "@type": z.string(),
      numberOfItems: z.number().optional(),
    }),
  ),
});

describe("JobCollectionPage", () => {
  it("turns a current collection into a fact-rich, connected search page", () => {
    const projection = getJobCollectionProjection(
      "location",
      "buffalo",
      getBuffaloNowProjection("2026-08-24", "2026-08-24T18:00:00.000Z"),
    );
    expect(projection).not.toBeNull();
    if (!projection) {
      throw new Error("Expected the Buffalo collection projection");
    }
    const collection = projection.data.collection;

    const { container } = render(
      <JobCollectionPage
        eyebrow="Buffalo Projects / Jobs / Location"
        title={`Jobs in ${collection.label}`}
        description={`Current openings in ${collection.label}.`}
        projection={projection}
        canonicalPath={`/jobs/location/${collection.slug}`}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "What the current sources show" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Current openings")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Related job collections" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Browse all Buffalo and WNY jobs" }),
    ).toHaveAttribute("href", "/jobs");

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
});
