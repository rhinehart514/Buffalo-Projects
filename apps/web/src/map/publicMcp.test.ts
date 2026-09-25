import { describe, expect, it } from "vitest";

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
        attributes: {
          workMode: { value: "onsite", basis: "posting", confidence: null },
          degree: null,
          seniority: null,
        },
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
        attributes: {
          workMode: { value: "onsite", basis: "posting", confidence: null },
          degree: null,
          seniority: { value: "senior", basis: "classified", confidence: 0.96 },
        },
        builderFit: null,
        skills: [],
      },
    ],
  },
];

const localOnly = { run: null, spendBudget: async () => true };

describe("findWhatMatters", () => {
  it("returns public source actions without private or invented fields", async () => {
    const result = await findWhatMatters(
      {
        request: "entry-level healthcare jobs in Amherst",
        kinds: ["job"],
      },
      {
        getItems: () => items,
        jev: localOnly,
        siteUrl: "https://buffalo.test",
      },
    );

    expect(result.results).toHaveLength(1);
    expect(result.mode).toBe("local");
    expect(result.filters).toMatchObject({
      resultTypes: ["job"],
      sectors: ["healthcare"],
      entryLevel: true,
      locations: ["amherst"],
    });
    expect(result.results[0]).toMatchObject({
      kind: "organization",
      title: "Example Health",
      path: "https://buffalo.test/jobs/employer/example-health",
      totalOpenings: 2,
      matchingOpenings: 1,
    });
    const [posting] =
      result.results[0]?.kind === "organization"
        ? result.results[0].postings
        : [];
    expect(posting).toMatchObject({
      id: "health-assistant",
      sourceUrl: "https://jobs.example.com/health-assistant",
      detailPath: "https://buffalo.test/jobs/health-assistant",
    });
    expect(posting?.checks).toEqual(
      expect.arrayContaining([
        {
          criterion: "entry-level",
          label: "Entry-level",
          status: "met",
          basis: "posting",
        },
        {
          criterion: "location",
          label: "Near Amherst",
          status: "met",
          basis: "posting",
        },
      ]),
    );
    expect(JSON.stringify(result)).not.toMatch(
      /uid|token|apiKey|privateProject|absolutePath/i,
    );
  });

  it("returns an honest empty result when no current record fits", async () => {
    const result = await findWhatMatters(
      { request: "marine biology jobs", kinds: ["job"] },
      {
        getItems: () => items,
        jev: localOnly,
      },
    );

    expect(result.results).toEqual([]);
    expect(result.boundaries.freshness).toContain("do not present");
  });
});
