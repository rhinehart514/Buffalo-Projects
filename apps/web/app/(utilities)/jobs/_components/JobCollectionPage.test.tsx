import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { JobCollectionPage } from "./JobCollectionPage";

import { INDEXABLE_CITY_COLLECTIONS } from "@/jobs/publicIndex";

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
    const collection = INDEXABLE_CITY_COLLECTIONS.at(-1);
    expect(collection).toBeDefined();
    if (!collection) {
      return;
    }

    const { container } = render(
      <JobCollectionPage
        eyebrow="Buffalo Projects / Jobs / Location"
        title={`Jobs in ${collection.label}`}
        description={`Current openings in ${collection.label}.`}
        jobs={collection.jobs}
        kind="location"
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
      collection.jobs.length,
    );
  });
});
