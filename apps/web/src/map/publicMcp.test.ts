import { describe, expect, it } from "vitest";

import { buildLocalSearchIntent } from "./publicSearch";
import { findWhatMatters } from "./publicMcp";
import type { PublicMapItem } from "./types";

const items: PublicMapItem[] = [
  {
    id: "organization:example-health",
    kind: "job",
    layers: ["job"],
    title: "Example Health",
    organization: "2 open roles",
    summary: "Two current source-verified openings.",
    locationLabel: "Amherst, NY",
    facts: ["Amherst, NY", "2 current openings"],
    sourceName: "Example Health",
    sourceUrl: null,
    detailPath: "/jobs/employer/example-health",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked Aug 25",
    geometry: null,
    openings: [
      {
        id: "health-assistant",
        title: "Entry-level health assistant",
        description: "Support patients and the care team.",
        detailPath: "/jobs/health-assistant",
        sourceUrl: "https://jobs.example.com/health-assistant",
        locationLabel: "Amherst, NY",
        compensation: "$42,000 a year",
        deadline: null,
        freshnessLabel: "Checked Aug 25",
        opportunityKind: "job",
        sector: "healthcare",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: 42_000,
        noDegreeRequired: false,
        degreeBasis: null,
        builderFit: null,
        skills: [],
      },
      {
        id: "senior-nurse",
        title: "Senior nurse",
        description: "Requires an active nursing license.",
        detailPath: "/jobs/senior-nurse",
        sourceUrl: "https://jobs.example.com/senior-nurse",
        locationLabel: "Buffalo, NY",
        compensation: null,
        deadline: null,
        freshnessLabel: "Checked Aug 25",
        opportunityKind: "job",
        sector: "healthcare",
        workMode: "onsite",
        employmentType: "full_time",
        annualMinimumPay: null,
        noDegreeRequired: false,
        degreeBasis: null,
        builderFit: null,
        skills: [],
      },
    ],
  },
];

describe("findWhatMatters", () => {
  it("returns public source actions without private or invented fields", async () => {
    const result = await findWhatMatters(
      {
        request: "entry-level healthcare jobs in Amherst",
        kinds: ["job"],
      },
      {
        getItems: () => items,
        interpret: async (request) => ({
          intent: buildLocalSearchIntent(request),
          mode: "local",
        }),
        siteUrl: "https://buffalo.test",
      },
    );

    expect(result.results).toHaveLength(1);
    expect(result.results[0]).toMatchObject({
      kind: "job",
      title: "Example Health",
      freshness: "Checked Aug 25",
      detailsUrl: "https://buffalo.test/jobs/employer/example-health",
    });
    expect(result.results[0]?.openings[0]).toMatchObject({
      id: "health-assistant",
      actionUrl: "https://jobs.example.com/health-assistant",
      detailsUrl: "https://buffalo.test/jobs/health-assistant",
    });
    expect(JSON.stringify(result)).not.toMatch(
      /uid|token|apiKey|privateProject|absolutePath/i,
    );
  });

  it("returns an honest empty result when no current record fits", async () => {
    const result = await findWhatMatters(
      { request: "marine biology jobs", kinds: ["job"] },
      {
        getItems: () => items,
        interpret: async (request) => ({
          intent: buildLocalSearchIntent(request),
          mode: "local",
        }),
      },
    );

    expect(result.results).toEqual([]);
    expect(result.boundaries.freshness).toContain("Do not present");
  });
});
