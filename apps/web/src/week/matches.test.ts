import { describe, expect, it } from "vitest";

import { WEEK_DAYS, weekMatches } from "./matches";

import type { SavedSearch } from "@/alerts/contracts";
import { CHART_DAYS } from "@/components/patterns/Chart";
import type { FirstSeenLedger } from "@/changes/firstSeen";
import { buildLocalSearchIntent } from "@/search/publicSearch";
import type { PublicMapItem, PublicMapOpening } from "@/search/types";

const AS_OF = new Date("2026-12-14T17:00:00.000Z");

function opening(id: string, title: string): PublicMapOpening {
  return {
    id,
    title,
    description: null,
    detailPath: `/jobs/${id}`,
    sourceUrl: `https://example.com/${id}`,
    locationLabel: "Buffalo, NY",
    compensation: "$24/hr",
    deadline: null,
    freshnessLabel: "Checked today",
    sector: "hospitality",
    workMode: "onsite",
    employmentType: "full_time",
    annualMinimumPay: null,
    attributes: { workMode: null, degree: null, seniority: null },
    builderFit: null,
    skills: [],
  };
}

const items: PublicMapItem[] = [
  {
    id: "organization:allentown-kitchen",
    kind: "job",
    layers: ["job"],
    title: "Allentown Kitchen",
    organization: "3 open roles",
    summary: "Current source-verified openings.",
    locationLabel: "Buffalo, NY",
    facts: ["Buffalo, NY"],
    sourceName: "Allentown Kitchen",
    sourceUrl: null,
    detailPath: "/jobs/employer/allentown-kitchen",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked today",
    geometry: null,
    openings: [
      opening("sous", "Lead cook"),
      opening("line", "Line cook"),
      opening("old-cook", "Prep cook"),
    ],
  },
];

const ledger: FirstSeenLedger = {
  updatedAt: AS_OF.toISOString(),
  jobs: {
    sous: { firstSeenAt: "2026-12-13T11:00:00.000Z", removedAt: null },
    line: { firstSeenAt: "2026-12-09T11:00:00.000Z", removedAt: null },
    // Seen 40 days ago: on the strip, past the fortnight of rows.
    "old-cook": { firstSeenAt: "2026-11-04T11:00:00.000Z", removedAt: null },
  },
  events: {},
  liveness: {},
};

const search: SavedSearch = {
  id: "kitchen",
  query: "cook",
  intent: buildLocalSearchIntent("cook"),
  mode: "local",
  layers: ["job"],
  createdAt: "2026-11-01T00:00:00.000Z",
};

describe("weekMatches", () => {
  it("draws the same span as every other day strip", () => {
    expect(WEEK_DAYS).toBe(CHART_DAYS);
  });

  it("lists a search's fortnight newest first and counts every match by its day", () => {
    const week = weekMatches({
      items,
      ledger,
      searches: [search],
      hidden: new Set(),
      asOf: AS_OF,
    });
    const rows = week.searches[0]?.rows ?? [];
    expect(rows.map((row) => row.jobId)).toEqual(["sous", "line"]);
    expect(rows[0]).toMatchObject({
      kind: "job",
      itemId: "organization:allentown-kitchen",
      title: "Lead cook",
      organization: "Allentown Kitchen",
      details: ["Buffalo, NY", "$24/hr"],
      path: "/jobs/sous",
    });
    expect(week.days).toHaveLength(WEEK_DAYS);
    // A day ago, five days ago and forty days ago: one tick each.
    expect(week.days[WEEK_DAYS - 2]).toBe(1);
    expect(week.days[WEEK_DAYS - 6]).toBe(1);
    expect(week.days[WEEK_DAYS - 41]).toBe(1);
    expect(week.days.reduce((sum, count) => sum + count, 0)).toBe(3);
  });

  it("keeps as many rows a search as it is asked for", () => {
    const rows = (rowsPerSearch: number) =>
      weekMatches({
        items,
        ledger,
        searches: [search],
        hidden: new Set(),
        asOf: AS_OF,
        rowsPerSearch,
      }).searches[0]?.rows.map((row) => row.jobId);
    expect(rows(1)).toEqual(["sous"]);
    expect(rows(Infinity)).toEqual(["sous", "line"]);
  });

  it("matches openings by place when a place is all the search says", () => {
    const rows = (query: string) =>
      weekMatches({
        items,
        ledger,
        searches: [{ ...search, query, intent: buildLocalSearchIntent(query) }],
        hidden: new Set(),
        asOf: AS_OF,
      }).searches[0]?.rows.map((row) => row.jobId);
    expect(rows("buffalo")).toEqual(["sous", "line"]);
    expect(rows("amherst")).toEqual([]);
  });

  it("leaves out a row the person hid, but still counts it on the strip", () => {
    const first = weekMatches({
      items,
      ledger,
      searches: [search],
      hidden: new Set(),
      asOf: AS_OF,
    });
    const hiddenKey = first.searches[0]?.rows[0]?.key;
    expect(hiddenKey).toBeDefined();
    const after = weekMatches({
      items,
      ledger,
      searches: [search],
      hidden: new Set([hiddenKey ?? ""]),
      asOf: AS_OF,
    });
    expect(after.searches[0]?.rows.map((row) => row.key)).not.toContain(
      hiddenKey,
    );
    expect(after.days).toEqual(first.days);
  });

  it("folds one employer's same role at several stores into one row and one match", () => {
    const chain: PublicMapItem = {
      ...items[0]!,
      openings: [
        opening("cook-18", "Line cook #18 Orchard Park"),
        opening("cook-24", "Line cook #24 Amherst"),
      ],
    };
    const chainLedger: FirstSeenLedger = {
      ...ledger,
      jobs: {
        "cook-18": { firstSeenAt: "2026-12-12T11:00:00.000Z", removedAt: null },
        "cook-24": { firstSeenAt: "2026-12-13T11:00:00.000Z", removedAt: null },
      },
    };
    const week = weekMatches({
      items: [chain],
      ledger: chainLedger,
      searches: [search],
      hidden: new Set(),
      asOf: AS_OF,
    });
    const rows = week.searches[0]?.rows ?? [];
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      jobId: "cook-24",
      title: "Line cook",
      details: ["Buffalo, NY", "2 openings"],
    });
    expect(week.days.reduce((sum, count) => sum + count, 0)).toBe(1);
    const hidden = weekMatches({
      items: [chain],
      ledger: chainLedger,
      searches: [search],
      hidden: new Set([rows[0]?.key ?? ""]),
      asOf: AS_OF,
    });
    expect(hidden.searches[0]?.rows).toEqual([]);
  });

  it("skips anything the ledger never published", () => {
    const week = weekMatches({
      items,
      ledger: { ...ledger, jobs: {} },
      searches: [search],
      hidden: new Set(),
      asOf: AS_OF,
    });
    expect(week.searches[0]?.rows).toEqual([]);
    expect(week.days.every((count) => count === 0)).toBe(true);
  });
});
