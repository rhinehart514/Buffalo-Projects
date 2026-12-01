import { describe, expect, it } from "vitest";

import { quickFind, quickFindEntries } from "./quickFind";
import type { PublicMapItem, PublicMapOpening } from "./types";

function item(overrides: Partial<PublicMapItem>): PublicMapItem {
  return {
    id: "item",
    kind: "job",
    title: "",
    organization: "",
    summary: "",
    locationLabel: "Buffalo",
    facts: [],
    sourceName: "Source",
    sourceUrl: null,
    detailPath: null,
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Current",
    geometry: null,
    ...overrides,
  };
}

function opening(title: string, detailPath: string): PublicMapOpening {
  return {
    id: detailPath,
    title,
    description: null,
    detailPath,
    sourceUrl: null,
    locationLabel: "Amherst",
    compensation: null,
    deadline: null,
    freshnessLabel: "Current",
    sector: "Health",
    workMode: "On site",
    employmentType: "Full-time",
    annualMinimumPay: null,
    attributes: {} as PublicMapOpening["attributes"],
    builderFit: null,
    skills: [],
  };
}

const ITEMS: PublicMapItem[] = [
  item({
    id: "org-kaleida",
    objectType: "organization",
    title: "Kaleida Health",
    organizationPath: "/organizations/kaleida-health",
    openings: [
      opening("Registered Nurse", "/jobs/rn-1"),
      opening("Data Scientist", "/jobs/ds-1"),
    ],
  }),
  item({
    id: "event-1",
    kind: "event",
    objectType: "event",
    title: "Data Science Night",
    organization: "Buffalo Data",
    detailPath: "/events/data-night",
  }),
  item({ id: "venue", kind: "venue", title: "Data Hall", detailPath: "/x" }),
  // The same opening reached twice is one row.
  item({
    id: "org-kaleida-2",
    objectType: "organization",
    title: "Kaleida Health",
    organizationPath: "/organizations/kaleida-health",
    openings: [opening("Registered Nurse", "/jobs/rn-1")],
  }),
];

describe("quickFind", () => {
  it("flattens organizations, their openings and events into one row each", () => {
    const entries = quickFindEntries(ITEMS);
    expect(entries.map((entry) => [entry.kind, entry.href])).toEqual([
      ["organization", "/organizations/kaleida-health"],
      ["job", "/jobs/rn-1"],
      ["job", "/jobs/ds-1"],
      ["event", "/events/data-night"],
    ]);
    expect(entries[1]?.detail).toBe("Kaleida Health · Amherst");
  });

  it("groups matches by noun with the letters that matched", () => {
    const result = quickFind(quickFindEntries(ITEMS), "data sci");
    expect(result.jobs.map((hit) => hit.title)).toEqual(["Data Scientist"]);
    expect(result.events.map((hit) => hit.title)).toEqual([
      "Data Science Night",
    ]);
    expect(result.organizations).toEqual([]);
    expect(result.jobs[0]?.indices).toEqual([0, 1, 2, 3, 5, 6, 7]);
  });

  it("caps each group", () => {
    const many = Array.from({ length: 9 }, (_, index) =>
      item({
        id: `e${index}`,
        kind: "event",
        title: `Meetup ${index}`,
        detailPath: `/events/m${index}`,
      }),
    );
    expect(quickFind(quickFindEntries(many), "meet", 3).events).toHaveLength(3);
  });
});
